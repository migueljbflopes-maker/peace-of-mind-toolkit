import { describe, expect, it, vi } from "vitest";
import { fulfillRedFolder, type PaidSession, type PurchaseRow, type PurchaseStore } from "./fulfillRedFolder";

const SESSION = "cs_test_abcdefghij123";
const paid: PaidSession = { email: "buyer@example.com", market: "uk", paidAt: new Date("2026-12-16T10:00:00Z"), amount: 2500, currency: "gbp" };

/** The `purchases` table in memory, with the same conflict rules. */
function memoryStore() {
  const rows = new Map<string, PurchaseRow & { email: string }>();
  let n = 0;
  const store: PurchaseStore = {
    async insertOnce(row) {
      if (!rows.has(row.stripe_session_id)) rows.set(row.stripe_session_id, { id: `p${++n}`, email: row.email, unlock_token: row.unlock_token, market: row.market, receipt_sent_at: null });
    },
    async bySession(id) {
      const row = rows.get(id);
      return row ? { id: row.id, unlock_token: row.unlock_token, market: row.market, receipt_sent_at: row.receipt_sent_at } : null;
    },
    async claimReceipt(id) {
      const row = [...rows.values()].find((r) => r.id === id);
      if (!row || row.receipt_sent_at) return false;
      row.receipt_sent_at = "now";
      return true;
    },
    async releaseReceipt(id) {
      const row = [...rows.values()].find((r) => r.id === id);
      if (row) row.receipt_sent_at = null;
    },
  };
  return { store, rows };
}

const deps = (sendEmail: ((to: string, email: { subject: string }) => Promise<boolean>) | null) => ({
  appUrl: "https://am-i-ready.com/",
  newUnlockToken: (() => {
    let i = 0;
    return () => String(++i).padStart(43, "T");
  })(),
  sendEmail,
  log: () => {},
});

describe("fulfillRedFolder: verify-purchase and red-folder-webhook deliver once (BOARD_DECISIONS 3.5)", () => {
  it("stores one purchase and sends one receipt with the unlock link", async () => {
    const { store, rows } = memoryStore();
    const send = vi.fn(async () => true);
    const delivery = await fulfillRedFolder(store, SESSION, paid, deps(send));
    expect(rows.size).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toBe("buyer@example.com");
    expect((send.mock.calls[0][1] as { text: string }).text).toContain(`https://am-i-ready.com/unlock?token=${delivery.unlockToken}&m=uk`);
    expect(delivery).toMatchObject({ purchaseId: "p1", market: "uk", receiptSent: true });
  });

  it("does nothing new when the webhook and /success both deliver the same session, in either order", async () => {
    const { store, rows } = memoryStore();
    const send = vi.fn(async () => true);
    const first = await fulfillRedFolder(store, SESSION, paid, deps(send));
    const second = await fulfillRedFolder(store, SESSION, paid, deps(send));
    expect(rows.size).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
  });

  it("sends one receipt when both run at the same time", async () => {
    const { store, rows } = memoryStore();
    const send = vi.fn(async () => true);
    await Promise.all([fulfillRedFolder(store, SESSION, paid, deps(send)), fulfillRedFolder(store, SESSION, paid, deps(send))]);
    expect(rows.size).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("releases the claim when Resend refuses, so the next delivery (a Stripe retry) sends it", async () => {
    const { store } = memoryStore();
    const refused = await fulfillRedFolder(store, SESSION, paid, deps(async () => false));
    expect(refused.receiptSent).toBe(false);
    const send = vi.fn(async () => true);
    const retried = await fulfillRedFolder(store, SESSION, paid, deps(send));
    expect(send).toHaveBeenCalledTimes(1);
    expect(retried.receiptSent).toBe(true);
  });

  it("claims no receipt as sent without a Resend key", async () => {
    const { store, rows } = memoryStore();
    const delivery = await fulfillRedFolder(store, SESSION, paid, deps(null));
    expect(delivery.receiptSent).toBe(false);
    expect([...rows.values()][0].receipt_sent_at).toBeNull();
  });

  it("refuses anything that is not a Checkout Session id", async () => {
    const { store, rows } = memoryStore();
    await expect(fulfillRedFolder(store, "pi_123", paid, deps(async () => true))).rejects.toThrow();
    expect(rows.size).toBe(0);
  });
});
