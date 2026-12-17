import { describe, it, expect, vi, beforeEach } from "vitest";

const server = vi.hoisted(() => ({
  calls: [] as { name: string; body: unknown }[],
  inserts: [] as { table: string; row: unknown }[],
  insertError: null as unknown,
  answer: { data: { ok: true, sent: true }, error: null } as { data: unknown; error: unknown },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      insert: async (row: unknown) => {
        server.inserts.push({ table, row });
        return { error: server.insertError };
      },
    }),
    functions: {
      invoke: async (name: string, options: { body: unknown }) => {
        server.calls.push({ name, body: options.body });
        return server.answer;
      },
    },
  },
}));

import { MARKET_PRICES } from "@/config/pricing";
import { answerSurvey, isValidEmail, joinWaitlist, sendSupplyList, startCheckout, verifyPurchase } from "./leads";

describe("sendSupplyList (docs/data-inventory.md: leads)", () => {
  beforeEach(() => {
    server.calls = [];
    server.answer = { data: { ok: true, sent: true }, error: null };
  });

  it("sends exactly email, country, household size and market", async () => {
    expect(await sendSupplyList({ email: " a@b.nl ", country: "NL", householdSize: 3 }, "nl")).toEqual({ ok: true, sent: true });
    expect(server.calls).toEqual([{ name: "send-supply-list", body: { email: "a@b.nl", country: "NL", householdSize: 3, market: "nl" } }]);
  });

  it("sends nothing for an invalid email", async () => {
    expect(await sendSupplyList({ email: "not-an-email", country: "NL", householdSize: 1 }, "nl")).toEqual({ ok: false });
    expect(server.calls).toEqual([]);
  });

  it("says sent only when the server says the provider accepted it", async () => {
    server.answer = { data: { ok: true, sent: false, reason: "recent" }, error: null };
    expect(await sendSupplyList({ email: "a@b.nl", country: "NL", householdSize: 1 }, "nl")).toEqual({ ok: true, sent: false, reason: "recent" });
    server.answer = { data: { ok: true, sent: false, reason: "whatever" }, error: null };
    expect(await sendSupplyList({ email: "a@b.nl", country: "NL", householdSize: 1 }, "nl")).toEqual({ ok: true, sent: false, reason: "unavailable" });
    server.answer = { data: { ok: true }, error: null };
    expect(await sendSupplyList({ email: "a@b.nl", country: "NL", householdSize: 1 }, "nl")).toEqual({ ok: true, sent: false, reason: "unavailable" });
  });

  it("reports a server error as a failure", async () => {
    server.answer = { data: null, error: { message: "nope" } };
    expect(await sendSupplyList({ email: "a@b.nl", country: "NL", householdSize: 1 }, "nl")).toEqual({ ok: false });
  });

  it("validates emails", () => {
    expect(isValidEmail("x@y.com")).toBe(true);
    expect(isValidEmail("x@y")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("startCheckout (C10: one checkout per market)", () => {
  beforeEach(() => {
    server.calls = [];
  });

  it("sends the market, the price shown and the visit's attribution, and nothing else", async () => {
    server.answer = { data: { url: "https://checkout.stripe.com/c/pay/cs_test_1" }, error: null };
    expect(await startCheckout("uk")).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" });
    expect(server.calls).toEqual([
      { name: "create-red-folder-checkout", body: { market: "uk", amount: MARKET_PRICES.uk.amount, currency: MARKET_PRICES.uk.currency, consent: false, attribution: { ad_consent: false } } },
    ]);
  });

  it("passes the immediate-delivery consent ticked on /preview", async () => {
    server.answer = { data: { url: "https://checkout.stripe.com/c/pay/cs_test_1" }, error: null };
    await startCheckout("nl", { consent: true });
    expect(server.calls).toEqual([
      { name: "create-red-folder-checkout", body: { market: "nl", amount: MARKET_PRICES.nl.amount, currency: MARKET_PRICES.nl.currency, consent: true, attribution: { ad_consent: false } } },
    ]);
  });

  it("refuses anything but an https URL", async () => {
    server.answer = { data: { error: "price_mismatch" }, error: { message: "409" } };
    expect(await startCheckout("us")).toEqual({ ok: false });
    server.answer = { data: { url: "javascript:alert(1)" }, error: null };
    expect(await startCheckout("nl")).toEqual({ ok: false });
  });
});

describe("verifyPurchase, answerSurvey, joinWaitlist (C11)", () => {
  beforeEach(() => {
    server.calls = [];
    server.inserts = [];
    server.insertError = null;
  });

  it("sends only the session id or the token, and keeps only what the server confirmed", async () => {
    server.answer = { data: { ok: true, purchaseId: "p-1", market: "uk", unlockToken: "t", receiptSent: true }, error: null };
    expect(await verifyPurchase({ sessionId: "cs_test_1" })).toEqual({ ok: true, purchaseId: "p-1", market: "uk", unlockToken: "t", receiptSent: true, canEdit: true });
    server.answer = { data: { ok: true, purchaseId: "p-1", market: "uk" }, error: null };
    expect(await verifyPurchase({ token: "abc" })).toEqual({ ok: true, purchaseId: "p-1", market: "uk", receiptSent: false, canEdit: true });
    expect(server.calls).toEqual([
      { name: "verify-purchase", body: { session_id: "cs_test_1" } },
      { name: "verify-purchase", body: { token: "abc" } },
    ]);
  });

  it("reads the 30-day edit window the server sends (feedback 2026-12-16)", async () => {
    server.answer = {
      data: { ok: true, purchaseId: "p-1", market: "nl", paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z", canEdit: true },
      error: null,
    };
    expect(await verifyPurchase({ token: "abc" })).toMatchObject({ canEdit: true, paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z" });
    server.answer = { data: { ok: true, purchaseId: "p-1", market: "nl", paidAt: "2026-11-01T10:00:00.000Z", editableUntil: "2026-12-01T10:00:00.000Z", canEdit: false }, error: null };
    expect(await verifyPurchase({ token: "abc" })).toMatchObject({ ok: true, canEdit: false });
    server.answer = { data: { ok: true, purchaseId: "p-1", market: "nl", editableUntil: "soon" }, error: null };
    expect(await verifyPurchase({ token: "abc" })).not.toHaveProperty("editableUntil");
  });

  it("a 4xx is a definite no; anything else may pass on a retry", async () => {
    server.answer = { data: null, error: { context: { status: 402 } } };
    expect(await verifyPurchase({ sessionId: "cs_test_1" })).toEqual({ ok: false, reason: "not_unlocked" });
    server.answer = { data: null, error: { context: { status: 502 } } };
    expect(await verifyPurchase({ sessionId: "cs_test_1" })).toEqual({ ok: false, reason: "unavailable" });
    server.answer = { data: { ok: true }, error: null };
    expect(await verifyPurchase({ sessionId: "cs_test_1" })).toEqual({ ok: false, reason: "unavailable" });
  });

  it("stores a survey answer as purchase id, question and yes/no only", async () => {
    expect(await answerSurvey("p-1", "continuity", "no")).toBe(true);
    expect(server.inserts).toEqual([{ table: "survey_answers", row: { purchase_id: "p-1", question: "continuity", answer: "no" } }]);
    server.insertError = { message: "duplicate" };
    expect(await answerSurvey("p-1", "continuity", "yes")).toBe(false);
  });

  it("joins the waitlist with the email and the source only", async () => {
    expect(await joinWaitlist(" a@b.nl ")).toBe(true);
    expect(await joinWaitlist("nope")).toBe(false);
    expect(server.inserts).toEqual([{ table: "waitlist", row: { email: "a@b.nl", source: "continuity" } }]);
  });
});
