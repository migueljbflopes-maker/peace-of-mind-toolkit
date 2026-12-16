/**
 * The Checkout Session for the Red Folder (docs/BOARD_DECISIONS.md 3.4,
 * 3.5), in the visitor's market: €29 in NL, £25 in the UK, $29 in the US.
 * The price charged comes from the market's Stripe Price ID secret
 * (`PRICE_SECRET`). Pure: no Deno or Stripe calls, so Vitest tests it.
 */
import { FUNNEL, type MarketId } from "../_shared/redFolder.ts";

export { FUNNEL };

export interface SessionConfig {
  priceId: string;
  appUrl: string;
  market: MarketId;
}

export function checkoutSessionParams({ priceId, appUrl, market }: SessionConfig) {
  const base = appUrl.replace(/\/+$/, "");
  const metadata = { funnel: FUNNEL, market };
  return {
    mode: "payment" as const,
    line_items: [{ price: priceId, quantity: 1 }],
    // Stripe collects the email on its page; we send it no personal data.
    // `m` keeps the market when the browser comes back (src/funnel/markets).
    success_url: `${base}/success?session_id={CHECKOUT_SESSION_ID}&m=${market}`,
    cancel_url: `${base}/preview?checkout=cancelled&m=${market}`,
    locale: "en" as const,
    // Stripe Tax (owner decision 2026-12-16). The three Prices are
    // tax-inclusive, so the total charged stays the price shown and
    // priceMatches() still holds; Stripe works out the VAT inside it. It is
    // collected only where the account has an active tax registration.
    automatic_tax: { enabled: true },
    // The legacy stripe-webhook ignores sessions carrying this (owner rule, 3.5).
    metadata,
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
