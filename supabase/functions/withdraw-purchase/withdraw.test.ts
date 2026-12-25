import { describe, expect, it, vi } from "vitest";
import { MAX_PER_ADDRESS, MAX_PER_HOUR, confirmationEmail, noticeEmail, parseWithdrawal, submittedLabel, withdraw, type WithdrawalStore } from "./withdraw";

const NOW = new Date("2026-12-25T09:05:00Z");
const W = { name: "J. de Boer", email: "anna@example.nl" };

function setup({ accepts = () => true, mine = 1, all = 1 }: { accepts?: (to: string) => boolean; mine?: number; all?: number } = {}) {
  const sent: { to: string; subject: string; text: string }[] = [];
  const store = {
    insert: vi.fn(async () => "w-1"),
    count: vi.fn(async (_since: Date, email?: string) => (email ? mine : all)),
    mark: vi.fn(async (_id: string, _column: string, _at: Date) => undefined),
    purchases: vi.fn(async () => [{ stripe_session_id: "cs_live_abc", paid_at: "2026-12-24T10:00:00Z", market: "nl" }]),
  } satisfies WithdrawalStore;
  const send = async (to: string, email: { subject: string; text: string }) => {
    if (accepts(to)) sent.push({ to, subject: email.subject, text: email.text });
    return accepts(to);
  };
  return { store, sent, run: () => withdraw(W, { store, send, now: NOW, log: () => undefined }) };
}

describe("withdraw-purchase (EU withdrawal function)", () => {
  it("takes a name and an email, nothing else, and no name that could carry a link", () => {
    expect(parseWithdrawal({ name: "  J.  de Boer ", email: " Anna@Example.nl ", reason: "x" })).toEqual(W);
    for (const name of ["Zoë O’Neill-Şahin", "李 小龙", "J.P. de Vries"]) expect(parseWithdrawal({ name, email: "a@b.nl" })?.name).toBe(name);
    for (const name of ["", "A", "see evil.com", "evil.co", "a.b.evil.nl", "http://x", "a@b.nl", "x".repeat(81), "call 0900", "a\u0007b"]) expect(parseWithdrawal({ name, email: "a@b.nl" }), name).toBeNull();
    for (const bad of [null, {}, { name: "Anna" }, { name: "Anna", email: "nope" }]) expect(parseWithdrawal(bad)).toBeNull();
  });

  it("tells us, then confirms to the buyer, and says when it was sent", async () => {
    const t = setup();
    expect(await t.run()).toEqual({ ok: true, submitted: "25 December 2026, 10:05 (Dutch time)", confirmationSent: true });
    expect(t.sent.map((s) => s.to)).toEqual(["welcome@am-i-ready.com", "anna@example.nl"]);
    expect(t.store.insert).toHaveBeenCalledWith(W, NOW);
    expect(t.store.mark.mock.calls.map((c) => c[1])).toEqual(["notified_at", "confirmed_at"]);
  });

  it("never says received when the notice to us was not accepted", async () => {
    const t = setup({ accepts: (to) => !to.startsWith("welcome@") });
    expect(await t.run()).toEqual({ ok: false, error: "unavailable" });
    expect(t.sent).toEqual([]);
    expect(t.store.mark).not.toHaveBeenCalled();
  });

  it("says so when only the buyer's confirmation failed", async () => {
    const t = setup({ accepts: (to) => to.startsWith("welcome@") });
    expect(await t.run()).toMatchObject({ ok: true, confirmationSent: false });
  });

  it("a second one the same day is a statement of its own; past the limits nothing is sent and nothing looks received", async () => {
    const again = setup({ mine: MAX_PER_ADDRESS, all: MAX_PER_HOUR });
    expect(await again.run()).toMatchObject({ ok: true, confirmationSent: true });
    expect(again.sent).toHaveLength(2);
    for (const over of [{ mine: MAX_PER_ADDRESS + 1 }, { all: MAX_PER_HOUR + 1 }]) {
      const t = setup(over);
      expect(await t.run()).toEqual({ ok: false, error: "unavailable" });
      expect(t.sent).toEqual([]);
      // Counted after it was written, so parallel requests see each other.
      expect(t.store.insert.mock.invocationCallOrder[0]).toBeLessThan(t.store.count.mock.invocationCallOrder[0]);
    }
  });

  it("a failed lookup still reaches us, and a time that could not be stored never reads as not received", async () => {
    const t = setup();
    t.store.purchases.mockRejectedValue(new Error("db"));
    t.store.mark.mockRejectedValue(new Error("db"));
    expect(await t.run()).toMatchObject({ ok: true, confirmationSent: true });
    expect(t.sent[0].text).toContain("could not be read. Look this email up in Stripe");
  });

  it("refuses an address that could carry a link or a wildcard", () => {
    for (const email of ["*@*.nl", "a<victim@x.nl>", "http://evil.com/x<victim@x.nl>", "//evil.com/x@y.nl", "a b@x.nl", "a@x"]) expect(parseWithdrawal({ name: "Anna", email }), email).toBeNull();
    expect(parseWithdrawal({ name: "Anna", email: "Anna.O'Neill+red_1@mail.example.nl" })?.email).toBe("anna.o'neill+red_1@mail.example.nl");
  });

  it("the emails hold the statement, its time and the refund date; the buyer's never says whether a purchase was found", () => {
    const buyer = confirmationEmail(W, NOW);
    for (const part of [buyer.text, buyer.html]) {
      expect(part).toContain("J. de Boer");
      expect(part).toContain("anna@example.nl");
      expect(part).toContain(submittedLabel(NOW));
      expect(part).toContain("I withdraw from my contract");
      expect(part).not.toMatch(/cs_live|found/);
    }
    const ours = noticeEmail(W, NOW, [{ stripe_session_id: "cs_live_abc", paid_at: "2026-12-24T10:00:00Z", market: "nl" }]);
    expect(ours.text).toContain("cs_live_abc");
    expect(ours.text).toContain("Refund by 8 January 2027, 10:05");
    expect(noticeEmail(W, NOW, []).text).toContain("No purchase found with this email");
  });
});
