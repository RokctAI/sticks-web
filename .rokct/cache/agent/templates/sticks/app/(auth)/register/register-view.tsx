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

// usesticks.com sign-up, drawn as Ray approved it (renders
// site-register-business.png and site-register-personal.png, 2026-12-14;
// "plans should not show like that in signup. should be like dropdown",
// "plan had price in dropdown"): the Sticks header, a "Sign up" title and
// "Pick a plan, make an account. You can change plan later.", then the
// Business | Personal pill (Business selected), Plan as one dropdown
// (preselected from ?plan=) with each plan's price ("Pro · $20/pm") on
// Personal and the plan's name only on Business ("Pro, yearly" for the year), where Company name shares
// its row (queue 80),
// Company name (Business only; Ray 2026-12-15: Personal says nothing more),
// Name, Email, Password, Country (preselected from where the visitor is; it
// decides the business's money, clock and tax), a full-width "Create account" pill
// and "Have an account? Sign in". Under Password, "Have a coupon?" opens a
// Coupon code box (Ray 2026-12-19: coupons from the hub's super admin give
// free access to chosen plans); a ?coupon= link opens it already filled.
// A sign-up that did not go through says so above the button, with the reason
// and what to do next (agent-sign-up-refusal.ts, queue item 396), and keeps
// what was typed. So does coming back from PayFast without paying: the form
// is kept in this tab (never the password) while the visitor is there.
// Installed by the Sticks block over
// auth_sdk's register view; auth_sdk's page and register action stay, and
// the config's post-account steps (the hub's email code) run after it.

"use client";

import {
  startTransition,
  useActionState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
} from "react";
import { unstable_rethrow, useRouter } from "next/navigation";

import { register, type ActionState } from "@/app/(auth)/actions";
import { paidSignupState } from "@/app/(auth)/agent-paid-signup";
import { withReturnPath } from "@/app/(auth)/return-to";
import {
  HAS_ACCOUNT,
  NO_ANSWER,
  NO_PLANS,
  STOPPED,
  fillIn,
  signUpRefusal,
  type SignUpRefusal,
} from "@/components/custom/auth/agent-sign-up-refusal";
import { AccountReady } from "@/components/custom/auth/sticks-paid-signup";
import { SIGN_UP_COUNTRIES, signUpCountry } from "@/components/custom/auth/agent-sign-up-countries";
import { forgetHeldForm, holdForm, readHeldForm } from "@/components/custom/auth/agent-held-form";
import {
  loadRegisterConfig,
  type RegisterCopy,
  type RegisterField,
  type RegisterStepProps,
} from "@/components/custom/auth/register-registry";
import { HiddenEmail } from "@/components/custom/hidden-email.client";
import { postTo } from "@/components/custom/post-to";
import { STICKS_HELP } from "@/components/custom/landing/sticks-landing-config";
import { SiteShell } from "@/components/custom/site-shell";
import { sticksPlanChoices, type SticksPlanChoice } from "@/app/(auth)/sticks-register-actions";
import { tx } from "@/app/lib/i18n/phrases";
import { useVisitorCountry } from "@/components/custom/landing/sticks-landing.client";
import { STICKS_PRICING, creditCount, fill, moneyText, pricePer } from "@/components/custom/landing/sticks-landing-config";
import type { PriceRates } from "@/components/custom/landing/sticks-sources";

/**
 * The price as the landing's PlanPrice shows it: a USD plan in the visitor's currency, whole units.
 * withPrice false (Business sign-up, where Plan shares its row with Company name; Ray 2026-12-15,
 * queue 80): the plan's name only, so the row has room for the company.
 */
export function planLabel(p: SticksPlanChoice, rates: PriceRates, code: string, withPrice = true): string {
  if (!withPrice) return p.yearly ? fill(tx(STICKS_PRICING.yearName), { plan: p.plan }) : p.name;
  if (!(p.cost > 0)) return p.name.toLowerCase() === "free" ? p.name : `${p.name} · ${tx("Free")}`;
  const local = p.currency === "USD" ? rates[code] : undefined;
  const amount = local ? Math.round(p.cost * local.fromUsd) : p.cost;
  const shown = local ? local.currency : p.currency;
  return `${p.plan} · ${pricePer(moneyText(amount, shown), tx(p.yearly ? STICKS_PRICING.per.Year : STICKS_PRICING.per.Month))}`;
}

/**
 * The lines under the plan box. What PayFast takes, for whoever doesn't read it in rand above: a visitor whose page
 * shows another currency, and a business, whose box has no price (queue item 687). And the plan's AI credits (772).
 */
export function planNotes(p: SticksPlanChoice | undefined, rates: PriceRates, code: string, business: boolean): string[] {
  if (!p || !(p.cost > 0)) return [];
  const notes: string[] = [];
  const rand = p.currency === "ZAR" ? 1 : p.currency === "USD" && rates.ZA?.currency === "ZAR" ? rates.ZA.fromUsd : 0;
  const inRand = (p.currency === "USD" ? rates[code]?.currency : p.currency) === "ZAR";
  if (rand > 0 && (business || !inRand)) {
    const price = pricePer(moneyText(Math.round(p.cost * rand), "ZAR"), tx(p.yearly ? STICKS_PRICING.per.Year : STICKS_PRICING.per.Month));
    notes.push(fill(tx(p.trialDays > 0 ? STICKS_PRICING.payRandTrial : STICKS_PRICING.payRand), { days: String(p.trialDays), price }));
  }
  if (p.credits) {
    const trial = p.trialDays > 0 && p.trialCredits;
    notes.push(fill(tx(trial ? STICKS_PRICING.signUpCreditsTrial : STICKS_PRICING.signUpCredits), { trial: String(p.trialCredits), n: creditCount(p.credits) }));
  }
  return notes;
}

export interface RegisterViewProps {
  copy: Required<RegisterCopy>;
  fields: RegisterField[];
  hasSteps: boolean;
  prefilled: Record<string, string | null>;
  /** The Sticks plans with prices, read on the server by this block's page.tsx. */
  plans?: SticksPlanChoice[];
  /** The landing's price rates and the edge's country, for planLabel. */
  rates?: PriceRates;
  country?: string;
  next?: string | null;
}

/** "Thandi Nkosi" -> first "Thandi", last "Nkosi"; one word is both (the hub needs a last name). */
export function splitName(full: string): { first: string; last: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: parts[0] };
  return { first: parts[0], last: parts.slice(1).join(" ") };
}

/** register(), but a call that never reached our site is an answer too, not a broken page. */
async function send(prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    return await register(prev, fd);
  } catch (e) {
    unstable_rethrow(e);
    return { status: "failed", error: NO_ANSWER };
  }
}

/** Why it didn't go through and what to do next, brought into view: on a phone the button is at the bottom. */
function Refusal({ refusal }: { refusal: SignUpRefusal }) {
  const values = refusal.values.period ? { ...refusal.values, period: tx(refusal.values.period) } : refusal.values;
  const box = useRef<HTMLDivElement>(null);
  // In braces: newer browsers answer a scroll with a promise, and React would call that as the clean-up at the next refusal.
  useEffect(() => {
    box.current?.scrollIntoView({ block: "center" });
  }, [refusal]);
  return (
    <div ref={box} className={refusal.agree ? "sx-refused sx-asks" : "sx-refused"} role="alert">
      <strong>{fillIn(tx(refusal.head), values)}</strong>
      <p>{fillIn(tx(refusal.why), values)}</p>
      <p>{tx(refusal.next)}</p>
      {!refusal.agree && (
        <p>
          {tx("Still stuck? Write to")} <HiddenEmail {...STICKS_HELP} />
        </p>
      )}
    </div>
  );
}

export function RegisterView({ copy, prefilled, plans: initialPlans = [], rates = {}, country = "", next = null }: RegisterViewProps) {
  const code = useVisitorCountry(country);
  const router = useRouter();
  const [kind, setKind] = useState<"business" | "life">("business");
  const [plans, setPlans] = useState<SticksPlanChoice[]>(initialPlans);
  const [plan, setPlan] = useState(() => {
    const asked = prefilled.plan ?? "";
    if (asked && initialPlans.some((c) => c.name === asked)) return asked;
    return initialPlans.find((c) => c.name === "Pro")?.name ?? (initialPlans[0]?.name ?? asked);
  });
  const [company, setCompany] = useState("");
  // The one picked, else the one they are in, else South Africa, as every sign-up was before.
  const [picked, setPicked] = useState("");
  const place = picked || (signUpCountry(code)?.code ?? "ZA");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [noPlans, setNoPlans] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [paid, setPaid] = useState(false);
  const [coupon, setCoupon] = useState(() => (prefilled.voucher_code ?? "").toUpperCase());
  const [couponOpen, setCouponOpen] = useState(() => Boolean(prefilled.voucher_code));
  const [Step, setStep] = useState<ComponentType<RegisterStepProps> | null>(null);
  // The emailed code is done. One function for good: the code step asks again whenever it changes.
  const [verified, setVerified] = useState(false);
  const finish = useCallback(() => setVerified(true), []);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(send, { status: "idle" });

  // Only when the server could not read the hub: ask once more from here.
  useEffect(() => {
    if (initialPlans.length > 0) return;
    sticksPlanChoices()
      .catch((): SticksPlanChoice[] => [])
      .then((list) => {
        setPlans(list);
        setNoPlans(list.length === 0);
        setPlan((p) => (p && list.some((c) => c.name === p) ? p : (list[0]?.name ?? "")));
      });
  }, [initialPlans.length]);

  // Back from PayFast: the form as it was, and whether the payment came.
  const resume = useCallback(async () => {
    const held = readHeldForm();
    if (!held) return;
    setKind(held.kind);
    setCompany(held.company);
    setPicked(held.country);
    setName(held.name);
    setEmail(held.email);
    if (!prefilled.plan && held.plan) setPlan(held.plan);
    if (!prefilled.voucher_code && held.coupon) {
      setCoupon(held.coupon);
      setCouponOpen(true);
    }
    const now = await paidSignupState().catch(() => null);
    if (now?.status === "ready") setPaid(true);
    else if (now?.status === "failed" || now?.status === "made" || now?.status === "withdrawn" || (now?.status === "waiting" && now.paid)) router.replace("/register/paid");
    else if (now?.status === "cancelled" || (now?.status === "waiting" && now.paid === false)) setStopped(true);
  }, [prefilled.plan, prefilled.voucher_code, router]);
  useEffect(() => {
    resume();
    // The browser's Back button can show this page as it was left, without loading it again.
    const shown = (e: PageTransitionEvent) => {
      if (e.persisted) resume();
    };
    window.addEventListener("pageshow", shown);
    return () => window.removeEventListener("pageshow", shown);
  }, [resume]);

  const done = paid || state.status === "success";
  useEffect(() => {
    if (!done) return;
    forgetHeldForm();
    loadRegisterConfig().then(async (config) => {
      const first = config.steps[0];
      if (first) {
        const Loaded = (await first.load()).default;
        setStep(() => Loaded);
      }
      else finish();
    });
  }, [done, finish]);

  useEffect(() => {
    if (state.status === "payment" && state.payment) {
      holdForm({ kind, plan, company, country: place, name, email, coupon });
      postTo(state.payment.url, state.payment.fields);
    }
    // Once per answer: what was typed is read as it stands then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const refusal = useMemo(() => {
    if (stopped) return STOPPED;
    if (state.status === "user_exists") return signUpRefusal(HAS_ACCOUNT);
    if (state.status === "failed" || state.status === "invalid_data") return signUpRefusal(state.error);
    return noPlans ? signUpRefusal(NO_PLANS) : null;
    // `kind` as it was sent: switching it later must not reword the answer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopped, state, noPlans]);

  // What was asked is about the name, email and plan as they were sent: another one asks afresh.
  const [agreed, setAgreed] = useState<string[]>([]);
  const [changed, setChanged] = useState(false);
  useEffect(() => setChanged(false), [state]);
  const retype = (set: (value: string) => void) => (value: string) => {
    set(value);
    setChanged(true);
    setAgreed([]);
  };
  const asks = refusal?.agree && !changed ? refusal : null;
  const shown = refusal?.agree ? asks : refusal;

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    // Not a form action: React empties the boxes after one, refused or not.
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    const { first, last } = splitName(name);
    fd.delete("full_name");
    fd.set("first_name", first);
    fd.set("last_name", last);
    const yes = asks?.agree ? [...new Set([...agreed, asks.agree])] : agreed;
    setAgreed(yes);
    fd.set("agreed", yes.join(","));
    setStopped(false);
    startTransition(() => formAction(fd));
  };

  const notes = planNotes(plans.find((p) => p.name === plan), rates, code, kind === "business");

  if (verified) {
    return (
      <SiteShell>
        <AccountReady next={next} />
      </SiteShell>
    );
  }
  if (done && Step) {
    return (
      <SiteShell>
        <Step next={finish} skip={finish} email={email} siteName={state.siteName ?? null} />
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <div className="sx-split">
      <div className="sx-split-copy">
        <p className="sx-auth-kicker">{tx("Sign up")}</p>
        <h1 className="sx-auth-h">{tx("Your Sticks start here.")}</h1>
      </div>
      <form
        className="sx-auth-form"
        method="post"
        onSubmit={onSubmit}
      >
        <input type="hidden" name="profile_type" value={kind} />
        <div className="sx-pill" role="radiogroup" aria-label={tx("Account type")}>
          {(["business", "life"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              className={kind === k ? "on" : undefined}
              onClick={() => setKind(k)}
            >
              {tx(k === "business" ? "Business" : "Personal")}
            </button>
          ))}
        </div>
        <div className="sx-row">
          <div className="sx-field">
            <label className="sx-field">
              <span>{tx("Plan")}</span>
              <select name="plan" required value={plan} onChange={(e) => retype(setPlan)(e.target.value)}>
                {plans.length === 0 && <option value={plan}>{plan || tx(noPlans ? "No plans" : "Loading plans…")}</option>}
                {[false, true].map((yearly) => {
                  const list = plans.filter((p) => p.yearly === yearly);
                  const options = list.map((p) => (
                    <option key={p.name} value={p.name}>
                      {planLabel(p, rates, code, kind !== "business")}
                    </option>
                  ));
                  if (list.length === 0 || list.length === plans.length) return options;
                  return <optgroup key={String(yearly)} label={tx(yearly ? STICKS_PRICING.yearly : STICKS_PRICING.monthly)}>{options}</optgroup>;
                })}
              </select>
            </label>
          {/* A coupon has its own free days and credits, so with one typed neither line would be sure to hold. */}
          {notes.length > 0 && !coupon.trim() && (
            <div className="sx-plan-notes">
              {notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </div>
          )}
          </div>
        </div>
        {/* The country stands beside the company's name: it decides the money and tax, so it has to be seen. */}
        <div className="sx-row">
          {kind === "business" && (
            <label className="sx-field">
              <span>{tx("Company name")}</span>
              <input
                name="company_name"
                autoComplete="organization"
                required
                value={company}
                onChange={(e) => retype(setCompany)(e.target.value)}
              />
            </label>
          )}
          <label className="sx-field">
            <span>{tx("Country")}</span>
            <select name="country_code" autoComplete="country" required value={place} onChange={(e) => setPicked(e.target.value)}>
              {SIGN_UP_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="sx-row">
          <label className="sx-field">
            <span>{tx("Name")}</span>
            <input name="full_name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="sx-field">
            <span>{tx("Email")}</span>
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => retype(setEmail)(e.target.value)}
            />
          </label>
        </div>
        <label className="sx-field">
          <span>{tx("Password")}</span>
          <input name="password" type="password" autoComplete="new-password" required minLength={8} />
        </label>
        {couponOpen ? (
          <label className="sx-field">
            <span>{tx("Coupon code")}</span>
            <input
              name="voucher_code"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={tx("Your coupon")}
              value={coupon}
              onChange={(e) => setCoupon(e.target.value.toUpperCase())}
            />
          </label>
        ) : (
          <button type="button" className="sx-coupon-open" onClick={() => setCouponOpen(true)}>
            {tx("Have a coupon?")}
          </button>
        )}
        {shown && !pending && <Refusal refusal={shown} />}
        <button className="sx-submit" type="submit" disabled={pending}>
          {tx(asks?.go && !pending ? asks.go : "Create account")}
        </button>
        <p className="sx-auth-terms">
          {tx("By creating an account you accept the")} <a href="/legal/terms" target="_blank">{tx("Terms")}</a> {tx("and the")}{" "}
          <a href="/legal/privacy" target="_blank">{tx("Privacy policy")}</a>.
        </p>
        <p className="sx-auth-alt">
          {tx(copy.signInPrompt)} <a href={withReturnPath("/login", next)}>{tx(copy.signInLabel)}</a>
        </p>
      </form>
      </div>
    </SiteShell>
  );
}
