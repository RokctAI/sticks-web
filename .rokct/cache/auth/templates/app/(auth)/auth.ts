/*
 * Copyright (c) 2026 ROKCT INTELLIGENCE (PTY) LTD
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, version 3.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

import NextAuth, { CredentialsSignin, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import {
  PlatformGatewayError,
  platformCall,
} from "@/app/services/base/platform-gateway";
import { envBaseUrl, sameSite } from "@/app/services/base/tenant-hosts";

import { accountEmail, cleanEmail } from "./account-email";
import { authConfig } from "./auth.config";
import { loadTenantLink, type TenantLinkRecord } from "./tenant-link";
import {
  LOGIN_CMD,
  VERIFY_LOGIN_OTP_CMD,
  readTwoFactorChallenge,
  readTwoFactorFailure,
  type TwoFactorChallenge,
} from "./two-factor";

/** Minimum gap between subscription re-checks for a pending session. */
const SUBSCRIPTION_RETRY_MS = 60_000;
/** The longest a session read waits on the subscription re-check. */
const SUBSCRIPTION_CALL_TIMEOUT_MS = 5_000;
// How often a signed-in session reads its business's SDK list again.
const SDKS_REFRESH_MS = 10 * 60_000;
/** Where a platform administrator lands: the hub's own control pages. */
const PLATFORM_HOME = "/handson";

/**
 * The business's SDK list on the one site (Pulsar api.system.my_sdks): SDK
 * names, "*" for every SDK, or undefined when the backend gives no answer
 * (an older backend, a timeout). Never throws. session: null, because this
 * also runs inside the session callback; the Authorization header is the
 * credential.
 */
async function fetchSdks(
  baseUrl: string,
  authorization: string,
): Promise<string[] | "*" | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      platformCall<any>("api.system.my_sdks", undefined, {
        baseUrl,
        session: null,
        requireAuth: false,
        headers: { Authorization: authorization },
      }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("SDK list timed out")),
          SUBSCRIPTION_CALL_TIMEOUT_MS,
        );
      }),
    ]).finally(() => clearTimeout(timer));
    const v = r?.sdks;
    if (v === "*") return "*";
    if (Array.isArray(v) && v.every((x: unknown) => typeof x === "string")) return v;
  } catch (e) {
    console.warn("Could not read the business's SDK list", e);
  }
  return undefined;
}

/**
 * A right password whose sign-in needs a two-factor code (queue item 253,
 * ./two-factor.ts). The login action catches it and shows the code step.
 * `code` is the only part NextAuth ever puts in a URL, so the challenge and
 * the set-up link ride on their own fields, which only the server action
 * reads (server-side signIn rethrows this very error).
 */
export class TwoFactorRequired extends CredentialsSignin {
  code = "two_factor_required";
  readonly twoFactor: TwoFactorChallenge & { siteName: string | null };

  constructor(challenge: TwoFactorChallenge, siteName: string | null) {
    super("Two-factor code required");
    this.twoFactor = { ...challenge, siteName };
  }
}

/** A code that did not sign in: `retry` keeps the code step open. */
export class TwoFactorCodeRejected extends CredentialsSignin {
  code = "two_factor_rejected";
  readonly retry: boolean;
  readonly serverMessage: string;

  constructor(retry: boolean, serverMessage: string) {
    super("Two-factor code rejected");
    this.retry = retry;
    this.serverMessage = serverMessage;
  }
}

/**
 * No answer about the password at all: too many tries (`busy`), or the
 * platform didn't answer. The login action says so, because "wrong password"
 * sends a person with the right one round in circles.
 */
export class SignInUnanswered extends CredentialsSignin {
  code = "unanswered";
  readonly busy: boolean;

  constructor(busy: boolean) {
    super(busy ? "Too many sign-in tries" : "The platform did not answer the sign-in");
    this.busy = busy;
  }
}

/** The failed call as a sign-in nobody answered, or null when it was a real no. */
function unanswered(e: unknown): SignInUnanswered | null {
  if (!(e instanceof PlatformGatewayError)) return null;
  if (e.status === 429) return new SignInUnanswered(true);
  return e.reason === "http_error" && !(Number(e.status) >= 500) ? null : new SignInUnanswered(false);
}

const options = {
  ...authConfig,
  providers: [
    Credentials({
      async authorize(credentials) {
        const { password } = credentials;
        const email = cleanEmail(credentials.email); // ./account-email.ts
        // The second step of a two-factor sign-in (./two-factor.ts): the
        // challenge from the first step and the code typed. No password.
        const twoFactorChallenge =
          typeof credentials?.two_factor_challenge === "string"
            ? credentials.two_factor_challenge.trim()
            : "";
        const twoFactorCode =
          typeof credentials?.two_factor_code === "string"
            ? credentials.two_factor_code.trim()
            : "";
        try {
          // 1. Determine Base URL
          let baseUrl = process.env.ROKCT_BASE_URL;
          let siteName = (credentials?.site_name as string) || null;

          // Where this email's site comes from when the form named none is
          // the host's choice, not this file's: ./tenant-link.ts resolves it
          // through the first registered TenantLink, and its default is the
          // same drizzle lookup this block used to do inline (we need the
          // record later anyway, to decide whether there is anything to
          // remember the login against).
          const tenantLink = await loadTenantLink();
          // The link is a convenience: it remembers which site an email signed
          // in against. A lookup that fails (no POSTGRES_URL, database down)
          // must not decide the login. Log it and let the backend answer.
          let link: TenantLinkRecord | null = null;
          let linkLookupFailed = false;
          try {
            link = await tenantLink.resolveLink(
              email as string,
              siteName || twoFactorChallenge ? undefined : (password as string),
            );
          } catch (linkError) {
            linkLookupFailed = true;
            console.error(
              "[auth] tenant link lookup failed:",
              linkError,
            );
            const silence = siteName ? null : unanswered(linkError);
            if (silence) throw silence;
          }
          // With the lookup down and no site named, the default backend is a
          // guess: on a multi-tenant host it may not be this user's tenant.
          // Refuse rather than sign into the wrong site. A single-tenant host
          // has no lookup to fail (ROKCT_TENANT_LINK=single-tenant).
          if (linkLookupFailed && !siteName) return null;
          // The server already said no to this email and password.
          if (link?.refused) return null;
          // A named site outside the ones this page signs in to gets nothing.
          if (siteName && tenantLink.allowsSite && !tenantLink.allowsSite(siteName)) {
            return null;
          }

          if (siteName) {
            // Ensure protocol is present for the URL construction
            baseUrl = siteName.startsWith("http")
              ? siteName
              : `https://${siteName}`;
          } else {
            if (link && link.siteName) {
              siteName = link.siteName;
              baseUrl = siteName.startsWith("http")
                ? siteName
                : `https://${siteName}`;
            }
          }

          if (!baseUrl)
            throw new Error(
              "ROKCT_BASE_URL is not set and no site found for user.",
            );

          // 2. Login to Frappe
          let loginRes;
          let responseData: any;
          // Always-paas collapse for the deliveryplatform shell: every login
          // is a PaaS tenant login regardless of which form submitted it. The
          // non-paas branches below are kept verbatim from the source but are
          // unreachable here.
          let isPaaSLogin = true;

          if (isPaaSLogin) {
            // PaaS Login (via paas-login.tsx): Try Custom API first (for API
            // Keys). Rides the universal platform gateway with the
            // prefix-free cmd for the users manifest's
            // `{app_name}.api.user.login` whitelisted_methods key, through
            // the base kernel client: `requireAuth: false` and `session:
            // null` because there is no session yet (this IS the login) and
            // the explicit `baseUrl` keeps the call free of request-scope
            // reads; `throwOnError` so a failed call is told apart from a
            // rejected login the same way the raw fetch did (a non-2xx or a
            // connection failure both end in `return null`).
            // A two-factor second step sends the challenge and the code to
            // api.user.verify_login_otp instead; its reply is the same login
            // reply once the code is right (core user_api_v16.py).
            try {
              responseData = await platformCall<any>(
                twoFactorChallenge ? VERIFY_LOGIN_OTP_CMD : LOGIN_CMD,
                twoFactorChallenge
                  ? { tmp_id: twoFactorChallenge, otp: twoFactorCode }
                  : { usr: email, pwd: password },
                {
                  baseUrl,
                  session: null,
                  requireAuth: false,
                  throwOnError: true,
                  // Wrong passwords count against whoever typed them, not
                  // against everybody who signs in on this website.
                  visitor: true,
                },
              );
            } catch (e) {
              if (
                e instanceof PlatformGatewayError &&
                e.reason === "network_error"
              ) {
                console.warn("PaaS Login connection failed", e);
              }
              const silence = unanswered(e);
              if (silence) throw silence;
              return null;
            }
          } else {
            // Standard Login (via /login): Use Standard API
            // bypasses gateway: needs the Frappe sid Set-Cookie from native /api/method/login (read below for control:get_my_subscription); platformCall returns only the body and api.user.login issues API keys, not a sid.
            loginRes = await fetch(`${baseUrl}/api/method/login`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ usr: email, pwd: password }),
            });

            if (!loginRes.ok) return null;

            responseData = await loginRes.json();
          }

          // Handle different response structures
          let authData: any = {};
          let apiKey = null;
          let apiSecret = null;
          let refreshToken: string | null = null;
          let roles: string[] = [];
          let name = "";
          let homePage = "/"; // Default to root (Chat)
          // One site (queue item 273): the sign-in was at the platform address,
          // which takes platform administrators only (core platform_site.py),
          // and its reply says so. They are the platform's own staff, outside
          // every business: the hub answers them as its System Manager
          // (control lib/hub_home.py), and no business's plan is theirs.
          let platformAdmin = false;

          if (isPaaSLogin) {
            // api.user.login answers through api_response: HTTP 200 with
            // { data, message: "Logged In", status_code } -- there is no
            // `status` flag, and `message` is a plain string (platformCall
            // already unwrapped Frappe's own `message` envelope). A rejected
            // login carries status_code 401/403 and no data.
            const result = responseData || {};
            if (twoFactorChallenge) {
              // A code that did not sign in: wrong (ask again), or the
              // challenge is spent (sign in again), with the server's line.
              const failure = readTwoFactorFailure(result);
              if (failure) {
                throw new TwoFactorCodeRejected(failure.retry, failure.message);
              }
            } else {
              // A right password that needs a code: no token yet, so the
              // login action shows the code step for this challenge.
              const challenge = readTwoFactorChallenge(result);
              if (challenge) throw new TwoFactorRequired(challenge, siteName);
            }
            const code = Number(result.status_code ?? 200);
            if (code === 429 || code >= 500) throw new SignInUnanswered(code === 429);
            if (code >= 400 || !result.data?.access_token) return null;

            authData = result.data;
            if (authData.access_token) {
              [apiKey, apiSecret] = authData.access_token.split(":");
            }
            // Kept so refreshTokens() (actions.ts) can renew the session.
            refreshToken = authData.refresh_token || null;
            if (authData.user) {
              name = authData.user.firstname || (email as string).split("@")[0];
              if (authData.user.role) roles = [authData.user.role];
              if (authData.user.home_page) homePage = authData.user.home_page;
              // Only the site this app is configured with can say so.
              if (
                authData.user.platform_admin === true &&
                sameSite(baseUrl, envBaseUrl())
              ) {
                platformAdmin = true;
                roles = ["System Manager"];
                homePage = PLATFORM_HOME;
              }
            }
          } else {
            // Standard Login Response: { message: "Logged In", full_name: "...", home_page: "..." }
            if (responseData.message !== "Logged In") return null;

            name = responseData.full_name || (email as string).split("@")[0];
            if (responseData.home_page) homePage = responseData.home_page;
          }

          // The account the site signed in. After a two-factor code that is
          // the reply's own user, not the email the browser sent back with it.
          const account = accountEmail(email, authData.user?.email, !!twoFactorChallenge);

          // 2.5 Fetch Subscription Plan
          let plan = "Free";
          let status = "Free";
          let is_free_plan = 1;
          let is_ai = 1;
          let modules: string[] = [];
          let allowed_models: string[] = [];
          let subscriptionFetched = false;
          // True when the PaaS subscription call did not answer. The defaults
          // above (Free, no modules) stand until the jwt callback gets an answer.
          let subscriptionPending = false;

          if (platformAdmin) {
            // The platform address has no plan to read, so nothing is asked.
            plan = "Ultra";
            status = "Active";
            is_free_plan = 0;
            subscriptionFetched = true;
          } else if (isPaaSLogin) {
            try {
              // Universal gateway call — cmd is the prefix-free tenant
              // manifest key (never per-method URLs, never app-prefixed).
              const details = await platformCall<any>(
                "tenant.api.get_subscription_details",
                undefined,
                {
                  baseUrl,
                  headers: {
                    Authorization: `token ${apiKey}:${apiSecret}`,
                  },
                },
              );
              if (details) {
                if (details.plan) {
                  const match = details.plan.match(/^([^\(]+)/);
                  if (match) {
                    plan = match[1].trim();
                  } else {
                    plan = details.plan;
                  }
                }
                if (details.status) status = details.status;
                if (details.is_free_plan !== undefined)
                  is_free_plan = details.is_free_plan;
                if (details.is_ai !== undefined) is_ai = details.is_ai;
                if (details.modules) modules = details.modules;
                subscriptionFetched = true;
              }
            } catch (e) {
              console.warn("Failed to fetch subscription details", e);
            }
          } else {
            // NEW: Standard Login (Control Site) - Check for Hosting Client / SaaS Sub
            try {
              const cookie = loginRes?.headers.get("set-cookie");
              // Universal gateway call — the control gateway only serves
              // `control:`-prefixed cmds; this is the subscriptions
              // manifest's `control:get_my_subscription` key.
              const subData = await platformCall<any>(
                "control:get_my_subscription",
                undefined,
                {
                  baseUrl,
                  // GET keeps the cookie-authenticated call free of
                  // frappe's CSRF check on POSTs.
                  method: "GET",
                  headers: {
                    Cookie: cookie || "",
                  },
                },
              );

              if (subData) {
                // Only update if we actually found a subscription
                if (subData.status === "success" && subData.message) {
                  const details = subData.message;
                  plan = details.plan;
                  status = details.status;
                  is_free_plan = details.is_free_plan;
                  is_ai = details.is_ai; // Will be 0 for RPanel users
                  modules = details.modules || [];
                  subscriptionFetched = true;
                }
              }
            } catch (e) {
              console.warn("Failed to fetch control subscription", e);
            }
          }

          if (isPaaSLogin && !subscriptionFetched) subscriptionPending = true;

          // 2.6 One site: the SDKs the business's plan lists (Pulsar
          // api.system.my_sdks), so the menus leave out the rest (base_sdk
          // 1.74.0 sdk-access.ts; Ray 2026-12-19: "you will also hide buttons
          // in nextjs"). Unset when there is no answer: every link shows, and
          // the server refuses off-plan calls anyway.
          let sdks: string[] | "*" | undefined;
          if (platformAdmin) {
            sdks = "*";
          } else if (isPaaSLogin) {
            sdks = await fetchSdks(baseUrl, `token ${apiKey}:${apiSecret}`);
          }

          // Fallback / Admin Logic
          if (!subscriptionFetched) {
            if (
              roles.includes("System Manager") ||
              roles.includes("Administrator")
            ) {
              // Control Panel Admin / System Manager on non-tenant site -> Grant Ultra
              plan = "Ultra";
              status = "Active";
              is_free_plan = 0;
              is_ai = 1;
            }
          }

          // Derive allowed_models for frontend compatibility (runs for both fetched and fallback data)
          if (is_ai) {
            allowed_models.push("Gemini Flash");
            if (
              !is_free_plan &&
              (status === "Active" || status === "Trialing")
            ) {
              allowed_models.push("Gemini Pro");
            }
          }

          // 3. Remember the latest keys and site against the resolved link
          // (Persistence). Still conditional on a record existing, for the
          // same reason the drizzle version was: a login never creates one.
          if (link) {
            try {
              await tenantLink.rememberLogin(account, {
                siteName: siteName || new URL(baseUrl).hostname,
              });
            } catch (rememberError) {
              // The login itself succeeded; only the saved link is lost.
              console.error("[auth] could not remember login:", rememberError);
            }
          }

          // 5. Return User Details
          // Note: These fields are transient and not persisted to the DB
          return {
            id: account,
            email: account,
            name: name,
            apiKey: apiKey,
            apiSecret: apiSecret,
            refreshToken: refreshToken,
            homePage: homePage,
            siteName: siteName || new URL(baseUrl).hostname,
            roles: roles,
            isPaaS: isPaaSLogin,
            plan: plan,
            status: status,
            is_free_plan: is_free_plan,
            is_ai: is_ai,
            modules: modules,
            sdks: sdks,
            allowed_models: allowed_models,
            subscriptionPending: subscriptionPending,
            platformAdmin: platformAdmin,
          };
        } catch (e) {
          // These are answers for the login action, not failures.
          if (e instanceof TwoFactorRequired || e instanceof TwoFactorCodeRejected || e instanceof SignInUnanswered) {
            throw e;
          }
          console.error("Frappe Login Error:", e);
          return null;
        }
      },
    }),
  ],
  events: {
    // Signing out here ends the sign-in at the server too, so a copy of its
    // keys opens nothing any more. Only this sign-in: the person's phone and
    // apps have their own.
    async signOut(message) {
      const token = "token" in message ? message.token : null;
      if (!token?.apiKey || !token.apiSecret || !token.siteName) return;
      const site = String(token.siteName);
      const told = platformCall("api.user.logout", undefined, {
        baseUrl: site.startsWith("http") ? site : `https://${site}`,
        session: null,
        requireAuth: false,
        headers: { Authorization: `token ${token.apiKey}:${token.apiSecret}` },
      }).catch((e) => console.warn("The server did not hear the sign-out", e));
      // A server that takes its time doesn't keep anybody signed in here.
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([told, new Promise((done) => { timer = setTimeout(done, SUBSCRIPTION_CALL_TIMEOUT_MS); })]);
      clearTimeout(timer);
    },
  },
  callbacks: {
    async jwt({ token, user }) {
      // Sign-ins from before 2026-12-23 still carry one; nothing reads it.
      delete token.refreshToken;
      // A login whose subscription call failed carries the Free defaults
      // (see authorize). Re-ask the backend here, at most once a minute, so
      // a transient outage does not leave the paid plan withheld for the
      // whole session.
      if (
        !user &&
        token.subscriptionPending &&
        token.apiKey &&
        token.apiSecret &&
        token.siteName &&
        Date.now() - Number(token.subscriptionCheckedAt ?? 0) >=
          SUBSCRIPTION_RETRY_MS
      ) {
        token.subscriptionCheckedAt = Date.now();
        try {
          const site = String(token.siteName);
          const baseUrl = site.startsWith("http") ? site : `https://${site}`;
          // session: null - this runs inside the session callback, so the
          // gateway must not resolve the session again (that would re-enter
          // this callback). The explicit Authorization header is the credential.
          // Capped: this runs while a session is being read, so a slow backend
          // must not hold that request. On timeout the defaults stand and the
          // next check is a minute away.
          let timer: ReturnType<typeof setTimeout> | undefined;
          const details = await Promise.race([
            platformCall<any>("tenant.api.get_subscription_details", undefined, {
              baseUrl,
              session: null,
              requireAuth: false,
              headers: {
                Authorization: `token ${token.apiKey}:${token.apiSecret}`,
              },
            }),
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error("subscription refresh timed out")),
                SUBSCRIPTION_CALL_TIMEOUT_MS,
              );
            }),
          ]).finally(() => clearTimeout(timer));
          if (details) {
            const match = details.plan
              ? String(details.plan).match(/^([^\(]+)/)
              : null;
            token.plan = match ? match[1].trim() : details.plan || "Free";
            token.status = details.status || "Free";
            token.is_free_plan =
              details.is_free_plan !== undefined ? details.is_free_plan : 1;
            token.is_ai = details.is_ai !== undefined ? details.is_ai : 1;
            token.modules = details.modules || [];
            token.subscriptionPending = false;
          }

        } catch (e) {
          console.warn("Subscription refresh failed; keeping Free until it succeeds", e);
        }
      }
      // The business's SDK list again every few minutes, so a plan change
      // reaches the menus without signing in again.
      if (
        !user &&
        token.isPaaS &&
        !token.platformAdmin &&
        token.apiKey &&
        token.apiSecret &&
        token.siteName &&
        Date.now() - Number(token.sdksCheckedAt ?? 0) >= SDKS_REFRESH_MS
      ) {
        token.sdksCheckedAt = Date.now();
        const site = String(token.siteName);
        const sdks = await fetchSdks(
          site.startsWith("http") ? site : `https://${site}`,
          `token ${token.apiKey}:${token.apiSecret}`,
        );
        if (sdks !== undefined) token.sdks = sdks;
      }
      if (user) {
        token.sdksCheckedAt = Date.now();
        token.subscriptionPending = (user as any).subscriptionPending ?? false;
        token.subscriptionCheckedAt = token.subscriptionPending ? Date.now() : 0;
        token.id = user.id;
        token.apiKey = (user as any).apiKey;
        token.apiSecret = (user as any).apiSecret;
        token.roles = (user as any).roles;
        token.siteName = (user as any).siteName;
        token.isPaaS = (user as any).isPaaS;
        token.homePage = (user as any).homePage;
        token.plan = (user as any).plan;
        token.status = (user as any).status;
        token.is_free_plan = (user as any).is_free_plan;
        token.is_ai = (user as any).is_ai;
        token.modules = (user as any).modules;
        token.sdks = (user as any).sdks;
        token.platformAdmin = (user as any).platformAdmin ?? false;
        token.allowed_models = (user as any).allowed_models;
      }
      return token;
    },
    // What a page may know about the person. Never their keys: this answer
    // goes to the browser (/api/auth/session, server actions, page props).
    async session({ session, token }) {
      if (session.user && token.id) {
        session.user.id = token.id as string;
        (session.user as any).roles = token.roles;
        (session.user as any).siteName = token.siteName;
        (session.user as any).isPaaS = token.isPaaS;
        (session.user as any).homePage = token.homePage;
        (session.user as any).plan = token.plan;
        (session.user as any).status = token.status;
        (session.user as any).is_free_plan = token.is_free_plan;
        (session.user as any).is_ai = token.is_ai;
        (session.user as any).modules = token.modules;
        (session.user as any).sdks = token.sdks;
        (session.user as any).platformAdmin = token.platformAdmin;
        (session.user as any).allowed_models = token.allowed_models;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;

/**
 * The person's own keys to the backend, for server code only. They are read
 * from the sign-in cookie, which no page script can open. The one caller is
 * app/lib/session.ts, which keeps them out of anything sent to the browser;
 * everything else uses auth() below, which never has them (queue item 584).
 */
export const { auth: authWithKeys } = NextAuth({
  ...options,
  callbacks: {
    ...options.callbacks,
    async session(params: any) {
      const session = await options.callbacks.session(params);
      if (session.user && params.token.id) {
        (session.user as any).apiKey = params.token.apiKey;
        (session.user as any).apiSecret = params.token.apiSecret;
      }
      return session;
    },
  },
});

export const { handlers, auth, signIn, signOut } = NextAuth(options);
