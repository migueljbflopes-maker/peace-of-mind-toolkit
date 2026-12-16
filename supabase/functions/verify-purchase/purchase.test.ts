import { describe, expect, it } from "vitest";
import { FUNNEL } from "../_shared/redFolder";
import { paidRedFolderSession, parseVerifyRequest, unlockUrl } from "./purchase";

const TOKEN = "A".repeat(43);

describe("verify-purchase (BOARD_DECISIONS 3.5)", () => {
  it("accepts a Checkout Session id or an unlock token, nothing else", () => {
    expect(parseVerifyRequest({ session_id: "cs_test_abcdefghij123" })).toEqual({ kind: "session", sessionId: "cs_test_abcdefghij123" });
    expect(parseVerifyRequest({ token: TOKEN })).toEqual({ kind: "token", token: TOKEN });
    for (const bad of [null, {}, { session_id: "pi_123" }, { session_id: "cs_test_x/../y" }, { token: "short" }, { token: 42 }]) {
      expect(parseVerifyRequest(bad), JSON.stringify(bad)).toEqual({ kind: "invalid" });
    }
  });

  const paid = {
    metadata: { funnel: FUNNEL, market: "us" },
    payment_status: "paid",
    status: "complete",
    customer_details: { email: " buyer@example.com " },
    amount_total: 2900,
    currency: "usd",
    created: 1_797_000_000,
  };

  it("unlocks only a paid, complete Red Folder session with an email", () => {
    expect(paidRedFolderSession(paid)).toEqual({
      email: "buyer@example.com",
      market: "us",
      paidAt: new Date(1_797_000_000_000),
      amount: 2900,
      currency: "usd",
      amountTax: 0,
    });
    expect(paidRedFolderSession({ ...paid, total_details: { amount_tax: 503 } })?.amountTax).toBe(503);
    expect(paidRedFolderSession({ ...paid, metadata: {} })).toBeNull();
    expect(paidRedFolderSession({ ...paid, metadata: { funnel: "legacy" } })).toBeNull();
    expect(paidRedFolderSession({ ...paid, payment_status: "unpaid" })).toBeNull();
    expect(paidRedFolderSession({ ...paid, status: "open" })).toBeNull();
    expect(paidRedFolderSession({ ...paid, customer_details: null })).toBeNull();
    expect(paidRedFolderSession({ ...paid, metadata: { funnel: FUNNEL, market: "xx" } })?.market).toBe("nl");
  });

  it("links to /unlock with the token and the market", () => {
    expect(unlockUrl("https://am-i-ready.com/", TOKEN, "uk")).toBe(`https://am-i-ready.com/unlock?token=${TOKEN}&m=uk`);
  });
});
