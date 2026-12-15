import { describe, it, expect, vi, beforeEach } from "vitest";

const server = vi.hoisted(() => ({
  calls: [] as { name: string; body: unknown }[],
  answer: { data: { ok: true, sent: true }, error: null } as { data: unknown; error: unknown },
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => {
      throw new Error("the funnel writes no table directly");
    },
    functions: {
      invoke: async (name: string, options: { body: unknown }) => {
        server.calls.push({ name, body: options.body });
        return server.answer;
      },
    },
  },
}));

import { MARKET_PRICES } from "@/config/pricing";
import { isValidEmail, sendSupplyList, startCheckout } from "./leads";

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

  it("sends the market and the price shown, and nothing else", async () => {
    server.answer = { data: { url: "https://checkout.stripe.com/c/pay/cs_test_1" }, error: null };
    expect(await startCheckout("uk")).toEqual({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" });
    expect(server.calls).toEqual([
      { name: "create-red-folder-checkout", body: { market: "uk", amount: MARKET_PRICES.uk.amount, currency: MARKET_PRICES.uk.currency } },
    ]);
  });

  it("refuses anything but an https URL", async () => {
    server.answer = { data: { error: "price_mismatch" }, error: { message: "409" } };
    expect(await startCheckout("us")).toEqual({ ok: false });
    server.answer = { data: { url: "javascript:alert(1)" }, error: null };
    expect(await startCheckout("nl")).toEqual({ ok: false });
  });
});
