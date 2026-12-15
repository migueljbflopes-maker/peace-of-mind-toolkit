import { describe, it, expect } from "vitest";
import { FUNNEL, checkoutSessionParams } from "./session";

describe("create-red-folder-checkout session (BOARD_DECISIONS 3.4, 3.5)", () => {
  const params = checkoutSessionParams({ priceId: "price_123", appUrl: "https://amiready-staging.pages.dev/" });

  it("is a one-time payment for the one configured price", () => {
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_123", quantity: 1 }]);
  });

  it("returns to /success with the session id, or to /preview when cancelled", () => {
    expect(params.success_url).toBe("https://amiready-staging.pages.dev/success?session_id={CHECKOUT_SESSION_ID}");
    expect(params.cancel_url).toBe("https://amiready-staging.pages.dev/preview?checkout=cancelled");
  });

  it("is tagged for the legacy webhook to ignore, on the session and the payment", () => {
    expect(FUNNEL).toBe("red_folder_v1_1");
    expect(params.metadata).toEqual({ funnel: FUNNEL });
    expect(params.payment_intent_data.metadata).toEqual({ funnel: FUNNEL });
  });

  it("sends Stripe no customer data", () => {
    expect(params).not.toHaveProperty("customer_email");
    expect(params).not.toHaveProperty("customer");
  });
});
