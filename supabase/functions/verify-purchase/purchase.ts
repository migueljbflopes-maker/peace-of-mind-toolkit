/**
 * The decisions of verify-purchase, without Deno, Stripe or Supabase, so
 * Vitest tests them (docs/BOARD_DECISIONS.md 3.5).
 */
import { CHECKOUT_SESSION_ID, FUNNEL, UNLOCK_TOKEN, isEmail, marketOf, type MarketId } from "../_shared/redFolder.ts";

export type VerifyRequest = { kind: "session"; sessionId: string } | { kind: "token"; token: string } | { kind: "invalid" };

/** `{ "session_id": "cs_…" }` from /success, or `{ "token": "…" }` from /unlock. */
export function parseVerifyRequest(body: unknown): VerifyRequest {
  const b = body as { session_id?: unknown; token?: unknown } | null;
  if (typeof b?.session_id === "string" && CHECKOUT_SESSION_ID.test(b.session_id)) return { kind: "session", sessionId: b.session_id };
  if (typeof b?.token === "string" && UNLOCK_TOKEN.test(b.token)) return { kind: "token", token: b.token };
  return { kind: "invalid" };
}

export interface PaidSession {
  email: string;
  market: MarketId;
  paidAt: Date;
  amount: number;
  currency: string;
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
  };
}

export function unlockUrl(appUrl: string, token: string, market: MarketId): string {
  return `${appUrl.replace(/\/+$/, "")}/unlock?token=${token}&m=${market}`;
}
