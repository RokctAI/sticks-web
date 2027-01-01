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

import { NextAuthConfig } from "next-auth";

import { AI_FIRST } from "@/app/config/compose";
import { routeAllowed } from "@/components/custom/nav/sdk-access";

import { RETURN_TO_PARAM, safeReturnPath, withReturnPath } from "./return-to";
import { keepSignedIn } from "./keep-signed-in";
import { isSignedOut } from "./signed-out";

/**
 * Where a signed-in person starts, on a site whose own front page stays the
 * public one (usesticks.com): ROKCT_SIGNED_IN_HOME, set in next.config.mjs.
 * Unset: / sends them on by role, as before.
 */
const SIGNED_IN_HOME = safeReturnPath(process.env.ROKCT_SIGNED_IN_HOME);

/** Who the /admin pages are for: the roles the server answers their calls to. */
const ADMIN_ROLES = ["admin", "System Manager", "Administrator"];

/**
 * To the sign-in page, and from there back to the page that was wanted.
 * NextAuth's own redirect names that page in a word the sign-in page doesn't read.
 */
const signInFirst = (wanted: URL) =>
  Response.redirect(new URL(withReturnPath("/login", wanted.pathname + wanted.search), wanted));

export const authConfig = {
  pages: {
    signIn: "/login",
    newUser: "/",
  },
  providers: [
    // added later in auth.ts since it requires bcrypt which is only compatible with Node.js
    // while this file is also used in non-Node.js environments
  ],
  callbacks: {
    // The middleware renews the sign-in cookie on every answer, so it is the
    // one that must not renew a sign-in that was signed out (./signed-out.ts),
    // and the one that gets new keys before they stop (./keep-signed-in.ts).
    async jwt({ token }) {
      return (await isSignedOut(token.signInId)) ? null : keepSignedIn(token);
    },
    // The middleware reads the session through this config alone, not through
    // auth.ts, so what authorized() below needs is copied here. Only for a
    // platform administrator (queue item 273): anyone else's is as before.
    session({ session, token }) {
      if (session.user && token.platformAdmin) {
        (session.user as any).platformAdmin = true;
        (session.user as any).homePage = token.homePage;
      }
      // Their role, for the /admin pages below.
      if (session.user && token.roles) (session.user as any).roles = token.roles;
      // The SDKs of the business's plan, for the pages below.
      if (session.user && token.sdks) (session.user as any).sdks = token.sdks;
      return session;
    },
    authorized({ auth, request: { nextUrl, method } }) {
      let isLoggedIn = !!auth?.user;
      let isOnChat = nextUrl.pathname.startsWith("/");
      let isOnRegister = nextUrl.pathname.startsWith("/register");
      let isOnLogin = nextUrl.pathname.startsWith("/login");

      // Only a page that is opened: a page that is already open and signs the
      // person in goes on asking this address (the emailed code after a
      // sign-up), and a redirect would leave it without its answer.
      if (isLoggedIn && (isOnLogin || isOnRegister) && method !== "POST") {
        // Already signed in: straight on to where the link was going.
        const next = safeReturnPath(nextUrl.searchParams.get(RETURN_TO_PARAM));
        return Response.redirect(new URL(next ?? SIGNED_IN_HOME ?? "/", nextUrl));
      }

      // The front page is the public one there, signed in or not.
      if (SIGNED_IN_HOME && nextUrl.pathname === "/") return true;

      if (isOnRegister || isOnLogin) {
        return true; // Always allow access to register and login pages
      }

      let isOnHandsOn = nextUrl.pathname.startsWith("/handson");
      if (isOnHandsOn && !isLoggedIn) {
        return signInFirst(nextUrl);
      }
      // One site: a page of an SDK the business's plan leaves out doesn't open
      // by its address either (the menus leave it out, and the server refuses
      // its calls).
      if (isOnHandsOn && !routeAllowed((auth?.user as any)?.sdks, nextUrl.pathname)) {
        return Response.redirect(new URL("/handson", nextUrl));
      }

      // The /admin pages open for an administrator only (queue item 584). The
      // server refuses anyone else's calls, but the empty page used to open.
      // A site with a signed-in home of its own has no such pages and says
      // itself what the address answers (usesticks.com: page not found).
      if (!SIGNED_IN_HOME && /^\/admin(\/|$)/.test(nextUrl.pathname)) {
        if (!isLoggedIn) return signInFirst(nextUrl);
        const roles: string[] = (auth?.user as any)?.roles ?? [];
        if (roles.some((role) => ADMIN_ROLES.includes(role))) return true;
        return Response.redirect(new URL("/", nextUrl));
      }

      if (isOnChat) {
        if (isLoggedIn) {
          // We need to check if we should redirect based on role/homePage
        } else {
          return true; // Allow access to root (PaaS Login) for unauthenticated users
        }
      }

      // One site: a platform administrator's home is the hub's control pages.
      if ((auth?.user as any)?.platformAdmin && nextUrl.pathname === "/") {
        return Response.redirect(new URL((auth?.user as any).homePage || "/handson", nextUrl));
      }

      if (isLoggedIn) {
        const isPaaS = (auth?.user as any)?.isPaaS;
        const homePage = (auth?.user as any)?.homePage;

        if (isPaaS) {
          // PaaS User Redirection

          // If they are on the root page, redirect them to their dashboard/admin
          if (nextUrl.pathname === "/") {
            // If backend provided a homePage, use it.
            if (homePage && homePage !== "/") {
              return Response.redirect(new URL(homePage, nextUrl));
            }

            // Fallback Role-based redirection
            const userRole = (auth?.user as any)?.roles?.[0]; // Assuming first role is primary
            if (
              ADMIN_ROLES.includes(userRole)
            ) {
              return Response.redirect(new URL("/paas/admin", nextUrl));
            } else if (["seller", "manager", "Seller"].includes(userRole)) {
              return Response.redirect(new URL("/paas/dashboard", nextUrl));
            }
          }
          // Otherwise let them go where they want (within PaaS usually)
          return true;
        } else {
          // Tenant User Redirection (Non-PaaS)

          // Prevent them from going to /paas/*
          if (nextUrl.pathname.startsWith("/paas")) {
            // Redirect to their homePage (likely /) or root
            return Response.redirect(new URL(homePage || "/", nextUrl));
          }

          // Compose-time gate: without the agent SDK the root chat surface
          // does not exist, so non-PaaS users' post-login home is /handson.
          if (!AI_FIRST && nextUrl.pathname === "/") {
            return Response.redirect(new URL("/handson", nextUrl));
          }

          // If they are on root, let them stay there (Chat)

          return true;
        }
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
