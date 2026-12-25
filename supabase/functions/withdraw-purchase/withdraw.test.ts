import { describe, expect, it, vi } from "vitest";
import { MAX_TRIES, confirmationEmail, noticeEmail, parseWithdrawal, submittedLabel, withdraw, type WithdrawalStore } from "./withdraw";

const NOW = new Date("2026-12-25T09:05:00Z");
const W = { name: "J. de Boer", email: "anna@example.nl" };

function setup({ accepts = () => true, recent = null, count = 0 }: { accepts?: (to: string) => boolean; recent?: Awaited<ReturnType<WithdrawalStore["recent"]>>; count?: number } = {}) {
  const sent: { to: string; subject: string }[] = [];
  const store = {
    recent: vi.fn(async () => recent),
    count: vi.fn(async () => count),
    insert: vi.fn(async () => "w-1"),
    mark: vi.fn(async () => undefined),
    purchases: vi.fn(async () => [{ stripe_session_id: "cs_live_abc", paid_at: "2026-12-24T10:00:00Z", market: "nl" }]),
  };
  const send = async (to: string, email: { subject: string }) => {
    if (accepts(to)) sent.push({ to, subject: email.subject });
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
    expect(t.store.mark.mock.calls.map((c) => (c as unknown[])[1])).toEqual(["notified_at", "confirmed_at"]);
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

  it("a second one the same day keeps the first time and sends nothing; failing tries stop too", async () => {
    const again = setup({ recent: { submittedAt: new Date("2026-12-25T07:00:00Z"), confirmed: true } });
    expect(await again.run()).toEqual({ ok: true, submitted: "25 December 2026, 08:00 (Dutch time)", confirmationSent: true });
    const flood = setup({ count: MAX_TRIES });
    expect((await flood.run()).ok).toBe(false);
    for (const t of [again, flood]) {
      expect(t.sent).toEqual([]);
      expect(t.store.insert).not.toHaveBeenCalled();
    }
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
