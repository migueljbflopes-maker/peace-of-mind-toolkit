import { describe, it, expect } from "vitest";
import { CONSENT_NOTICE, FUNNEL, checkoutSessionParams, consentOf, priceMatches, shownPriceOf } from "./session";

describe("create-red-folder-checkout session (BOARD_DECISIONS 3.4, 3.5; C10 multi-currency)", () => {
  const params = checkoutSessionParams({ priceId: "price_uk", appUrl: "https://amiready-staging.pages.dev/", market: "uk" });

  it("is a one-time payment for the market's configured price", () => {
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_uk", quantity: 1 }]);
  });

  it("returns to /success with the session id, or to /preview when cancelled, keeping the market", () => {
    expect(params.success_url).toBe("https://amiready-staging.pages.dev/success?session_id={CHECKOUT_SESSION_ID}&m=uk");
    expect(params.cancel_url).toBe("https://amiready-staging.pages.dev/preview?checkout=cancelled&m=uk");
  });

  it("is tagged with the funnel and the market, on the session and the payment", () => {
    expect(FUNNEL).toBe("red_folder_v1_1");
    expect(params.metadata).toEqual({ funnel: FUNNEL, market: "uk" });
    expect(params.payment_intent_data.metadata).toEqual({ funnel: FUNNEL, market: "uk" });
  });

  it("lets Stripe Tax work out the VAT inside the tax-inclusive price", () => {
    expect(params.automatic_tax).toEqual({ enabled: true });
  });

  it("records the immediate-delivery consent only when /preview sent the ticked box, and shows it on Stripe's page", () => {
    expect(consentOf({ consent: true })).toBe(true);
    expect(consentOf({ consent: "true" })).toBe(false);
    expect(consentOf(null)).toBe(false);
    const ticked = checkoutSessionParams({ priceId: "price_nl", appUrl: "https://am-i-ready.com", market: "nl", consent: true });
    expect(ticked.metadata).toEqual({ funnel: FUNNEL, market: "nl", digital_consent: "immediate_delivery_v1" });
    expect(ticked.payment_intent_data.metadata).toEqual(ticked.metadata);
    expect(params.custom_text.submit.message).toBe(CONSENT_NOTICE);
    expect(CONSENT_NOTICE).toMatch(/14-day right of withdrawal ends once it is unlocked/);
    expect(CONSENT_NOTICE).not.toMatch(/no questions/i);
  });

  it("sends Stripe no customer data", () => {
    expect(params).not.toHaveProperty("customer_email");
    expect(params).not.toHaveProperty("customer");
  });

  it("opens a payment only when Stripe charges exactly the price the page showed", () => {
    const shown = shownPriceOf({ market: "uk", amount: 25, currency: "GBP" });
    expect(shown).toEqual({ amount: 25, currency: "gbp" });
    expect(priceMatches({ unit_amount: 2500, currency: "gbp", active: true }, shown)).toBe(true);
    expect(priceMatches({ unit_amount: 2900, currency: "gbp", active: true }, shown)).toBe(false);
    expect(priceMatches({ unit_amount: 2500, currency: "eur", active: true }, shown)).toBe(false);
    expect(priceMatches({ unit_amount: 2500, currency: "gbp", active: false }, shown)).toBe(false);
    expect(priceMatches({ unit_amount: 2500, currency: "gbp" }, null)).toBe(false);
    expect(shownPriceOf({ amount: "25", currency: "GBP" })).toBeNull();
    expect(shownPriceOf({})).toBeNull();
  });
});
