/**
 * The Checkout Session for the Red Folder (docs/BOARD_DECISIONS.md 3.4,
 * 3.5), in the visitor's market: €29 in NL, £25 in the UK, $29 in the US.
 * The price charged comes from the market's Stripe Price ID secret
 * (`PRICE_SECRET`). Pure: no Deno or Stripe calls, so Vitest tests it.
 */
import { FUNNEL, type MarketId } from "../_shared/redFolder.ts";

export { FUNNEL };

/** The two Dutch pages that sell before anything is filled in, and their addresses. */
const PAY_PAGES = { landing: "/", builder: "/build" } as const;
export type PayPage = keyof typeof PAY_PAGES;

export interface SessionConfig {
  priceId: string;
  appUrl: string;
  market: MarketId;
  /** The buyer ticked the immediate-delivery box on /preview (UK and US; the Dutch pages have none). */
  consent?: boolean;
  /** The pay-first page that opened the payment, which is where cancelling returns. */
  from?: PayPage | null;
  /**
   * Purchase measurement (_shared/adMeasurement.ts measurementMetadata):
   * ad_consent and the UTM parameters, the masked IP and user agent for
   * Plausible, and fbc, fbp and the user agent for Meta only with consent.
   * Kept on the Checkout Session only, never on the PaymentIntent.
   */
  measurement?: Record<string, string>;
}

/**
 * Shown by Stripe above its pay button, and kept on the session as
 * `metadata.digital_consent` when /preview sent the ticked box: the record
 * that the buyer asked for immediate delivery and acknowledged losing the
 * 14-day withdrawal right (Consumer Rights Directive art. 16(m)).
 */
export const CONSENT_NOTICE =
  "You asked for your Red Folder PDF to be delivered immediately, and acknowledged that the statutory 14-day right of withdrawal ends once it is unlocked for download. Our own refund still applies: email welcome@am-i-ready.com within 14 days of paying for a full refund, no reason needed.";

/** Shown instead when no box was ticked: the buyer keeps the statutory 14 days (CRD art. 9). */
export const CANCEL_NOTICE =
  "You can cancel within 14 days of paying and get a full refund, no reason needed: email welcome@am-i-ready.com.";

/** Whether the request body carries the ticked consent box. */
export function consentOf(body: unknown): boolean {
  return (body as { consent?: unknown } | null)?.consent === true;
}

/** The pay-first page the request names; any other value is /preview (null). */
export function payPageOf(body: unknown): PayPage | null {
  const from = (body as { from?: unknown } | null)?.from;
  return from === "landing" || from === "builder" ? from : null;
}

export function checkoutSessionParams({ priceId, appUrl, market, consent = false, from = null, measurement = {} }: SessionConfig) {
  const base = appUrl.replace(/\/+$/, "");
  const metadata: Record<string, string> = { funnel: FUNNEL, market };
  if (consent) metadata.digital_consent = "immediate_delivery_v2";
  // Which page sold it, so the two can be compared in Stripe by paid sales.
  if (from) metadata.page = from;
  // Our own keys win over anything in `measurement`.
  const sessionMetadata: Record<string, string> = { ...measurement, ...metadata };
  return {
    mode: "payment" as const,
    line_items: [{ price: priceId, quantity: 1 }],
    // Stripe collects the email on its page; we send it no personal data.
    // `m` keeps the market when the browser comes back (src/funnel/markets).
    success_url: `${base}/success?session_id={CHECKOUT_SESSION_ID}&m=${market}`,
    // A pay-first buyer has no folder yet, and /preview would send them away.
    cancel_url: from && market === "nl" ? `${base}${PAY_PAGES[from]}?checkout=cancelled` : `${base}/preview?checkout=cancelled&m=${market}`,
    locale: "en" as const,
    // Stripe Tax (owner decision 2026-12-16). The three Prices are
    // tax-inclusive, so the total charged stays the price shown and
    // priceMatches() still holds; Stripe works out the VAT inside it. It is
    // collected only where the account has an active tax registration.
    automatic_tax: { enabled: true },
    custom_text: { submit: { message: consent ? CONSENT_NOTICE : CANCEL_NOTICE } },
    // The legacy stripe-webhook ignores sessions carrying this (owner rule, 3.5).
    metadata: sessionMetadata,
    payment_intent_data: { metadata },
  };
}

/** The price the visitor saw on our page, sent with the market. */
export interface ShownPrice {
  amount: number;
  currency: string;
}

export function shownPriceOf(body: unknown): ShownPrice | null {
  const b = body as { amount?: unknown; currency?: unknown } | null;
  if (typeof b?.amount !== "number" || !Number.isInteger(b.amount) || b.amount <= 0 || b.amount > 999) return null;
  if (typeof b.currency !== "string" || !/^[A-Za-z]{3}$/.test(b.currency)) return null;
  return { amount: b.amount, currency: b.currency.toLowerCase() };
}

/**
 * Whether the Stripe price charges exactly what the page showed (CLAUDE.md
 * "One price source"). When the build variable and the Stripe Price drift
 * apart, the checkout is refused instead of charging a different amount.
 */
export function priceMatches(price: { unit_amount: number | null; currency: string; active?: boolean }, shown: ShownPrice | null): boolean {
  return !!shown && price.active !== false && price.unit_amount === shown.amount * 100 && price.currency.toLowerCase() === shown.currency;
}
