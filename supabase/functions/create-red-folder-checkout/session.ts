/**
 * The Checkout Session for the €29 Red Folder (docs/BOARD_DECISIONS.md 3.4,
 * 3.5). Pure: no Deno or Stripe calls, so it is unit-tested with Vitest.
 */
export const FUNNEL = "red_folder_v1_1";

export interface SessionConfig {
  priceId: string;
  appUrl: string;
}

export function checkoutSessionParams({ priceId, appUrl }: SessionConfig) {
  const base = appUrl.replace(/\/+$/, "");
  return {
    mode: "payment" as const,
    line_items: [{ price: priceId, quantity: 1 }],
    // Stripe collects the email on its page; we send it no personal data.
    success_url: `${base}/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/preview?checkout=cancelled`,
    // The legacy stripe-webhook ignores sessions carrying this (owner rule, 3.5).
    metadata: { funnel: FUNNEL },
    payment_intent_data: { metadata: { funnel: FUNNEL } },
  };
}
