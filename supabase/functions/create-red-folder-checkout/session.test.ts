import { describe, it, expect } from "vitest";
import { CANCEL_NOTICE, CONSENT_NOTICE, FUNNEL, checkoutSessionParams, consentOf, payPageOf, priceMatches, shownPriceOf } from "./session";
import { cleanAttribution, measurementMetadata } from "../_shared/adMeasurement";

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
    expect(ticked.metadata).toEqual({ funnel: FUNNEL, market: "nl", digital_consent: "immediate_delivery_v2" });
    expect(ticked.payment_intent_data.metadata).toEqual(ticked.metadata);
    expect(ticked.custom_text.submit.message).toBe(CONSENT_NOTICE);
    // No box ticked (the Dutch pages): Stripe's page says the 14 days stand.
    expect(params.custom_text.submit.message).toBe(CANCEL_NOTICE);
    expect(CANCEL_NOTICE).toContain("cancel within 14 days of paying");
    expect(CANCEL_NOTICE).not.toMatch(/acknowledged|ends once/);
    expect(CONSENT_NOTICE).toMatch(/14-day right of withdrawal ends once it is unlocked/);
    expect(CONSENT_NOTICE).toContain("Our own refund still applies: email welcome@am-i-ready.com within 14 days of paying");
  });

  it("cancelling returns to the page that opened the payment: a Dutch pay-first page only when it says so", () => {
    expect(payPageOf({ from: "landing" })).toBe("landing");
    expect(payPageOf({ from: "builder" })).toBe("builder");
    for (const body of [null, {}, { from: "https://evil.example" }, { from: ["landing"] }, { from: "toString" }]) expect(payPageOf(body)).toBeNull();
    const session = (market: "nl" | "uk", from: "landing" | "builder" | null) =>
      checkoutSessionParams({ priceId: "p", appUrl: "https://am-i-ready.com/", market, from });
    expect(session("nl", "landing").cancel_url).toBe("https://am-i-ready.com/?checkout=cancelled");
    expect(session("nl", "builder").cancel_url).toBe("https://am-i-ready.com/build?checkout=cancelled");
    expect(session("nl", null).cancel_url).toBe("https://am-i-ready.com/preview?checkout=cancelled&m=nl");
    expect(session("uk", "landing").cancel_url).toBe("https://am-i-ready.com/preview?checkout=cancelled&m=uk");
  });

  it("keeps which page sold it on the session and the payment, for comparing the two in Stripe", () => {
    const p = checkoutSessionParams({ priceId: "p", appUrl: "https://am-i-ready.com", market: "nl", from: "builder" });
    expect(p.metadata).toEqual({ funnel: FUNNEL, market: "nl", page: "builder" });
    expect(p.payment_intent_data.metadata).toEqual(p.metadata);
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

  describe("purchase measurement in the metadata", () => {
    const visitor = { ip: "203.0.113.77", ua: "Mozilla/5.0 Buyer" };
    const FBP = "fb.1.1766000000123.1234567890";
    const FBC = "fb.1.1766000000123.IwAR0abc";

    it("without consent: UTM parameters, ad_consent false and the masked IP for Plausible, no Meta id", () => {
      const measurement = measurementMetadata(cleanAttribution({ ad_consent: false, fbp: FBP, utm_source: "facebook" }), visitor);
      const p = checkoutSessionParams({ priceId: "price_nl", appUrl: "https://am-i-ready.com", market: "nl", measurement });
      expect(p.metadata).toEqual({
        funnel: FUNNEL,
        market: "nl",
        ad_consent: "false",
        utm_source: "facebook",
        pl_ip: "203.0.113.0",
        pl_ua: "Mozilla/5.0 Buyer",
      });
      expect(JSON.stringify(p.metadata)).not.toContain("203.0.113.77");
    });

    it("with consent: fbc, fbp and the user agent too, on the session and never on the payment", () => {
      const measurement = measurementMetadata(cleanAttribution({ ad_consent: true, fbc: FBC, fbp: FBP, utm_campaign: "nl" }), visitor);
      const p = checkoutSessionParams({ priceId: "price_nl", appUrl: "https://am-i-ready.com", market: "nl", consent: true, measurement });
      expect(p.metadata).toMatchObject({ ad_consent: "true", fbc: FBC, fbp: FBP, ua: "Mozilla/5.0 Buyer", utm_campaign: "nl" });
      expect(p.payment_intent_data.metadata).toEqual({ funnel: FUNNEL, market: "nl", digital_consent: "immediate_delivery_v2" });
    });

    it("never lets measurement overwrite the funnel tag or the market", () => {
      const p = checkoutSessionParams({ priceId: "p", appUrl: "https://am-i-ready.com", market: "uk", measurement: { funnel: "old", market: "nl" } });
      expect(p.metadata).toMatchObject({ funnel: FUNNEL, market: "uk" });
    });
  });
});
