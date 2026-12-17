/**
 * What red-folder-webhook does with a verified Stripe event, without Deno,
 * Stripe or Supabase, so Vitest tests it (docs/BOARD_DECISIONS.md 3.5).
 */
import { CHECKOUT_SESSION_ID, isRedFolder } from "../_shared/redFolder.ts";
import { paidRedFolderSession, type PaidSession } from "../_shared/fulfillRedFolder.ts";
import type { PurchaseSession } from "../_shared/adMeasurement.ts";

/** The only events the Stripe endpoint is subscribed to. */
export const RED_FOLDER_EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
] as const;

export type WebhookAction =
  | { kind: "deliver"; sessionId: string; paid: PaidSession; session: PurchaseSession }
  | { kind: "payment_failed"; sessionId: string }
  | { kind: "ignore"; reason: "other_event" | "other_funnel" | "not_paid" };

export function webhookAction(event: { type: string; data: { object: unknown } }): WebhookAction {
  if (!(RED_FOLDER_EVENTS as readonly string[]).includes(event.type)) return { kind: "ignore", reason: "other_event" };
  const session = event.data.object as Parameters<typeof paidRedFolderSession>[0] & { id?: unknown };
  // Sessions of the old purchase flow belong to the legacy stripe-webhook.
  if (!isRedFolder(session) || typeof session.id !== "string" || !CHECKOUT_SESSION_ID.test(session.id)) {
    return { kind: "ignore", reason: "other_funnel" };
  }
  if (event.type === "checkout.session.async_payment_failed") return { kind: "payment_failed", sessionId: session.id };
  // checkout.session.completed arrives unpaid for a delayed payment method;
  // that purchase is delivered on checkout.session.async_payment_succeeded.
  const paid = paidRedFolderSession(session);
  return paid ? { kind: "deliver", sessionId: session.id, paid, session: session as PurchaseSession } : { kind: "ignore", reason: "not_paid" };
}
