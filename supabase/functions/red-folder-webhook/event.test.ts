import { describe, expect, it } from "vitest";
import { FUNNEL } from "../_shared/redFolder";
import { RED_FOLDER_EVENTS, webhookAction } from "./event";

const session = (over: Record<string, unknown> = {}) => ({
  id: "cs_live_abcdefghij123",
  metadata: { funnel: FUNNEL, market: "nl" },
  payment_status: "paid",
  status: "complete",
  customer_details: { email: "buyer@example.com" },
  amount_total: 2900,
  currency: "eur",
  created: 1_797_000_000,
  ...over,
});
const event = (type: string, object: unknown) => ({ type, data: { object } });

describe("red-folder-webhook (BOARD_DECISIONS 3.5)", () => {
  it("delivers a paid Red Folder session on checkout.session.completed", () => {
    const action = webhookAction(event("checkout.session.completed", session()));
    expect(action).toMatchObject({ kind: "deliver", sessionId: "cs_live_abcdefghij123", paid: { email: "buyer@example.com", market: "nl", amount: 2900 } });
  });

  it("waits for async_payment_succeeded when the session completes unpaid (delayed payment method)", () => {
    expect(webhookAction(event("checkout.session.completed", session({ payment_status: "unpaid" })))).toEqual({ kind: "ignore", reason: "not_paid" });
    expect(webhookAction(event("checkout.session.async_payment_succeeded", session()))).toMatchObject({ kind: "deliver" });
  });

  it("delivers nothing when a delayed payment fails", () => {
    expect(webhookAction(event("checkout.session.async_payment_failed", session({ payment_status: "unpaid" })))).toEqual({
      kind: "payment_failed",
      sessionId: "cs_live_abcdefghij123",
    });
  });

  it("leaves sessions of the old purchase flow to the legacy webhook", () => {
    expect(webhookAction(event("checkout.session.completed", session({ metadata: {} })))).toEqual({ kind: "ignore", reason: "other_funnel" });
    expect(webhookAction(event("checkout.session.completed", session({ metadata: null })))).toEqual({ kind: "ignore", reason: "other_funnel" });
  });

  it("ignores every other event type and malformed session ids", () => {
    expect(webhookAction(event("payment_intent.succeeded", session()))).toEqual({ kind: "ignore", reason: "other_event" });
    expect(webhookAction(event("checkout.session.completed", session({ id: "cs_x/../y" })))).toEqual({ kind: "ignore", reason: "other_funnel" });
    expect(RED_FOLDER_EVENTS).toEqual(["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.async_payment_failed"]);
  });
});
