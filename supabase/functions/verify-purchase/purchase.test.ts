import { describe, expect, it } from "vitest";
import { FUNNEL } from "../_shared/redFolder";
import { EDIT_WINDOW_DAYS, editWindow, paidRedFolderSession, parseVerifyRequest, unlockUrl } from "./purchase";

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
      consent: false,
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

describe("verify-purchase: 30 days of free edits and re-downloads (feedback 2026-12-16)", () => {
  it("the window is 30 days from the Checkout Session's creation", () => {
    expect(EDIT_WINDOW_DAYS).toBe(30);
    const paidAt = new Date("2026-12-16T10:00:00Z");
    expect(editWindow(paidAt, new Date("2026-12-20T10:00:00Z"))).toEqual({ paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z", canEdit: true });
    expect(editWindow(paidAt, new Date("2027-01-15T09:59:59Z")).canEdit).toBe(true);
    expect(editWindow(paidAt, new Date("2027-01-15T10:00:00Z")).canEdit).toBe(false);
    expect(editWindow(paidAt, new Date("2027-03-01T00:00:00Z")).canEdit).toBe(false);
  });

  it("a paid session's created time sets the window", () => {
    const session = paidRedFolderSession({
      metadata: { funnel: FUNNEL, market: "nl" },
      payment_status: "paid",
      status: "complete",
      customer_details: { email: "buyer@example.com" },
      created: Date.parse("2026-12-16T10:00:00Z") / 1000,
    })!;
    expect(editWindow(session.paidAt, new Date("2026-12-17T00:00:00Z")).editableUntil).toBe("2027-01-15T10:00:00.000Z");
  });

  it("a stored purchase without a usable paid date can no longer edit", () => {
    expect(editWindow(new Date("not a date"), new Date()).canEdit).toBe(false);
  });
});
