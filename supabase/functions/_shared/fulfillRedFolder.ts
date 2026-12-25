/**
 * Delivering a paid Red Folder purchase (docs/BOARD_DECISIONS.md 3.5), shared
 * by verify-purchase (the buyer reaches /success) and red-folder-webhook
 * (Stripe tells us, whether or not the buyer reaches /success).
 *
 * Delivery is: one row in `purchases` per Checkout Session, and the receipt
 * with the unlock link sent by Resend once. Both callers may run for the same
 * session, in any order and at the same time; the row is keyed by
 * `stripe_session_id` and the receipt is claimed before it is sent, so the
 * buyer gets one row and one email.
 *
 * Pure: the database and the email sender are passed in, no packages
 * (README, "Edge function dependencies"), so Vitest tests it.
 */
import { CHECKOUT_SESSION_ID, FUNNEL, isEmail, marketOf, purchaseEmail, type Email, type MarketId } from "./redFolder.ts";

export interface PaidSession {
  email: string;
  market: MarketId;
  paidAt: Date;
  amount: number;
  currency: string;
  /** The VAT inside `amount`, as Stripe Tax worked it out (0 where none was collected). */
  amountTax?: number;
  /** The buyer ticked the immediate-delivery box, so the receipt confirms that and not the 14 days. */
  consent?: boolean;
}

/**
 * A Checkout Session that unlocks the Red Folder: ours (funnel metadata),
 * paid, with an email. Anything else unlocks nothing.
 */
export function paidRedFolderSession(session: {
  metadata?: Record<string, string> | null;
  payment_status?: string;
  status?: string | null;
  customer_details?: { email?: string | null } | null;
  amount_total?: number | null;
  currency?: string | null;
  total_details?: { amount_tax?: number | null } | null;
  created?: number;
}): PaidSession | null {
  if (session.metadata?.funnel !== FUNNEL) return null;
  if (session.payment_status !== "paid" || session.status !== "complete") return null;
  const email = session.customer_details?.email?.trim() ?? "";
  if (!isEmail(email)) return null;
  return {
    email,
    market: marketOf(session.metadata?.market),
    paidAt: new Date((session.created ?? Math.floor(Date.now() / 1000)) * 1000),
    amount: session.amount_total ?? 0,
    currency: session.currency ?? "eur",
    amountTax: session.total_details?.amount_tax ?? 0,
    consent: !!session.metadata?.digital_consent,
  };
}

export function unlockUrl(appUrl: string, token: string, market: MarketId): string {
  return `${appUrl.replace(/\/+$/, "")}/unlock?token=${token}&m=${market}`;
}

export interface PurchaseRow {
  id: string;
  unlock_token: string;
  market: MarketId;
  receipt_sent_at: string | null;
}

/** The `purchases` table, as delivery needs it. */
export interface PurchaseStore {
  /** Writes the row unless one exists for this session; never overwrites. */
  insertOnce(row: { email: string; stripe_session_id: string; paid_at: string; unlock_token: string; market: MarketId }): Promise<void>;
  bySession(sessionId: string): Promise<PurchaseRow | null>;
  /** Sets receipt_sent_at if it is still empty; true only for the caller that set it. */
  claimReceipt(id: string): Promise<boolean>;
  /** Empties receipt_sent_at again after a send that was not accepted. */
  releaseReceipt(id: string): Promise<void>;
}

export interface Delivery {
  purchaseId: string;
  market: MarketId;
  unlockToken: string;
  /** True once Resend accepted the receipt, in this call or an earlier one. */
  receiptSent: boolean;
}

export interface DeliveryDeps {
  appUrl: string;
  newUnlockToken: () => string;
  /** Null when RESEND_API_KEY is missing: nothing is sent and the claim is released. */
  sendEmail: ((to: string, email: Email) => Promise<boolean>) | null;
  log: (message: string) => void;
}

export async function fulfillRedFolder(store: PurchaseStore, sessionId: string, paid: PaidSession, deps: DeliveryDeps): Promise<Delivery> {
  if (!CHECKOUT_SESSION_ID.test(sessionId)) throw new Error("not a Checkout Session id");

  // One row per session, whoever gets here first.
  await store.insertOnce({
    email: paid.email,
    stripe_session_id: sessionId,
    paid_at: paid.paidAt.toISOString(),
    unlock_token: deps.newUnlockToken(),
    market: paid.market,
  });
  const row = await store.bySession(sessionId);
  if (!row) throw new Error("purchase not stored");

  const delivery: Delivery = { purchaseId: row.id, market: row.market, unlockToken: row.unlock_token, receiptSent: !!row.receipt_sent_at };
  if (row.receipt_sent_at) return delivery;

  // Claim the send first, so /success and the webhook never send two receipts.
  if (!(await store.claimReceipt(row.id))) return delivery;
  if (!deps.sendEmail) {
    deps.log("RESEND_API_KEY missing: receipt not sent");
    await store.releaseReceipt(row.id);
    return delivery;
  }
  const email = purchaseEmail({ ...paid, unlockUrl: unlockUrl(deps.appUrl, row.unlock_token, row.market) });
  if (await deps.sendEmail(paid.email, email)) return { ...delivery, receiptSent: true };
  deps.log("receipt not accepted by Resend");
  await store.releaseReceipt(row.id);
  return delivery;
}

/**
 * The store over a Supabase client with the service role. Typed loosely so
 * this file imports no package; both callers pass a supabase-js client.
 */
// deno-lint-ignore no-explicit-any
export function supabasePurchaseStore(db: { from(table: string): any }): PurchaseStore {
  return {
    async insertOnce(row) {
      const { error } = await db.from("purchases").upsert(row, { onConflict: "stripe_session_id", ignoreDuplicates: true });
      if (error) throw new Error(`purchase insert failed: ${error.message}`);
    },
    async bySession(sessionId) {
      const { data, error } = await db
        .from("purchases")
        .select("id, unlock_token, market, receipt_sent_at")
        .eq("stripe_session_id", sessionId)
        .maybeSingle();
      if (error) throw new Error(`purchase read failed: ${error.message}`);
      return data ? { ...data, market: marketOf(data.market) } : null;
    },
    async claimReceipt(id) {
      const { data, error } = await db
        .from("purchases")
        .update({ receipt_sent_at: new Date().toISOString() })
        .eq("id", id)
        .is("receipt_sent_at", null)
        .select("id");
      if (error) throw new Error(`receipt claim failed: ${error.message}`);
      return !!data?.length;
    },
    async releaseReceipt(id) {
      await db.from("purchases").update({ receipt_sent_at: null }).eq("id", id);
    },
  };
}
