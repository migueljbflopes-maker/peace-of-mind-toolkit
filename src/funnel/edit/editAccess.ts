/**
 * Free edits and re-downloads for 30 days after payment, on this device
 * (feedback 2026-12-16; owner decision: after the 30 days the paywall comes
 * back). verify-purchase answers with `editableUntil`; this file keeps it
 * in local storage with the session id and the payment date. Nothing about
 * the payment itself (amount, card, email) is kept. Nothing here talks to
 * a server.
 */
export const EDIT_WINDOW_DAYS = 30;
export const EDIT_ACCESS_KEY = "amiready.funnel.paid.v1";

export interface EditAccess {
  /** The Stripe Checkout Session id from /success; empty when unlocked by the email link. */
  sessionId: string;
  paidAt: string;
  editableUntil: string;
}

const DAY = 24 * 60 * 60 * 1000;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const isDate = (v: unknown): v is string => typeof v === "string" && Number.isFinite(Date.parse(v));

export function loadEditAccess(): EditAccess | null {
  try {
    const v = JSON.parse(storage()?.getItem(EDIT_ACCESS_KEY) ?? "null") as Partial<EditAccess> | null;
    if (!v || typeof v.sessionId !== "string" || !isDate(v.paidAt) || !isDate(v.editableUntil)) return null;
    // Never believe a window longer than the one we sell.
    if (Date.parse(v.editableUntil) - Date.parse(v.paidAt) > EDIT_WINDOW_DAYS * DAY + 60_000) return null;
    return { sessionId: v.sessionId, paidAt: v.paidAt, editableUntil: v.editableUntil };
  } catch {
    return null;
  }
}

export function saveEditAccess(access: EditAccess): void {
  try {
    const { sessionId, paidAt, editableUntil } = access;
    storage()?.setItem(EDIT_ACCESS_KEY, JSON.stringify({ sessionId, paidAt, editableUntil }));
  } catch {
    // Not remembered: the email link unlocks again within the 30 days.
  }
}

/** The stored access while it is still inside its window, else null. */
export function activeEditAccess(now: Date = new Date()): EditAccess | null {
  const access = loadEditAccess();
  return access && now.getTime() < Date.parse(access.editableUntil) ? access : null;
}

/** "15 January 2027", in English (the funnel is English only during the sprint). */
export function formatEditDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
}
