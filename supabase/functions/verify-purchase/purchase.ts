/**
 * The decisions of verify-purchase, without Deno, Stripe or Supabase, so
 * Vitest tests them (docs/BOARD_DECISIONS.md 3.5).
 */
import { CHECKOUT_SESSION_ID, UNLOCK_TOKEN } from "../_shared/redFolder.ts";

// Feedback 2026-12-16: free edits and re-downloads for 30 days after payment.
export { EDIT_WINDOW_DAYS, editWindow, type EditWindow } from "../_shared/redFolder.ts";

export type VerifyRequest = { kind: "session"; sessionId: string } | { kind: "token"; token: string } | { kind: "invalid" };

/** `{ "session_id": "cs_…" }` from /success, or `{ "token": "…" }` from /unlock. */
export function parseVerifyRequest(body: unknown): VerifyRequest {
  const b = body as { session_id?: unknown; token?: unknown } | null;
  if (typeof b?.session_id === "string" && CHECKOUT_SESSION_ID.test(b.session_id)) return { kind: "session", sessionId: b.session_id };
  if (typeof b?.token === "string" && UNLOCK_TOKEN.test(b.token)) return { kind: "token", token: b.token };
  return { kind: "invalid" };
}

// Shared with red-folder-webhook since the receipt can also go out from there.
export { paidRedFolderSession, unlockUrl, type PaidSession } from "../_shared/fulfillRedFolder.ts";
