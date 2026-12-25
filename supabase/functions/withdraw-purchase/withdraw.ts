/**
 * The online withdrawal function (Directive 2011/83/EU, article 11a), without
 * Deno, Supabase or Resend so Vitest tests it. The database and the email
 * sender are passed in.
 */
import { SELLER, SUPPORT_EMAIL, type Email } from "../_shared/redFolder.ts";

export interface Withdrawal {
  name: string;
  email: string;
}

/**
 * Stricter than the shared check: this address is typed by a stranger, gets an
 * email and is looked up. No brackets, colons, slashes or `*` (a wildcard in a
 * PostgREST pattern). Anyone with a rarer address can email us instead.
 */
const ADDRESS = /^[a-z0-9.!#$%&'+=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

/**
 * Letters, spaces and the marks names use. The name is repeated in the email
 * to the address given, so nothing that reads as a link may pass: a full stop
 * only after an initial or at the end ("J.P. de Boer").
 */
const NAME = /^(?:[\p{L}\p{M}'’\- ]|\.(?= |$|\p{L}\.)){2,80}$/u;

export function parseWithdrawal(body: unknown): Withdrawal | null {
  const b = body as Record<string, unknown> | null;
  const name = typeof b?.name === "string" ? b.name.trim().replace(/\s+/g, " ") : "";
  const email = typeof b?.email === "string" ? b.email.trim().toLowerCase() : "";
  return NAME.test(name) && email.length <= 254 && ADDRESS.test(email) ? { name, email } : null;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "25 December 2026, 10:05 (Dutch time)". */
export function submittedLabel(at: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return `${Number(parts.day)} ${MONTHS[Number(parts.month) - 1]} ${parts.year}, ${parts.hour}:${parts.minute} (Dutch time)`;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const plain = (subject: string, lines: string[]): Email => ({
  subject,
  text: lines.join("\n"),
  html: `<!DOCTYPE html><html lang="en"><body style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:#231e1b;">${lines
    .map((l) => (l ? `<p style="margin:0 0 6px 0;">${escape(l)}</p>` : "<br>"))
    .join("")}</body></html>`,
});

const statement = (w: Withdrawal, at: Date) => [
  '"I withdraw from my contract for the purchase of The Red Folder (printable PDF)."',
  "",
  `Name: ${w.name}`,
  `Email used to pay: ${w.email}`,
  `Sent: ${submittedLabel(at)}`,
];

/** To the buyer: the confirmation of receipt the law asks for, with what was sent and when. */
export function confirmationEmail(w: Withdrawal, at: Date): Email {
  return plain("We received your withdrawal", [
    "We received this withdrawal:",
    "",
    ...statement(w, at),
    "",
    "If you paid for the Red Folder with this email address in the 14 days before that, we refund the full price within 14 days, to the way you paid. You don't need to do anything else.",
    `If you didn't send this, or paid with another email address, reply or write to ${SUPPORT_EMAIL}.`,
    "",
    SELLER,
  ]);
}

export interface PurchaseMatch {
  stripe_session_id: string;
  paid_at: string;
  market: string;
}

/** To us: what to refund in Stripe, and by when. */
export function noticeEmail(w: Withdrawal, at: Date, purchases: PurchaseMatch[] | null): Email {
  const due = new Date(at.getTime() + 14 * 864e5);
  return plain("Withdrawal: refund needed", [
    ...statement(w, at),
    "",
    ...(!purchases
      ? ["The purchase list could not be read. Look this email up in Stripe."]
      : purchases.length
        ? ["Purchases with this email:", ...purchases.map((p) => `${submittedLabel(new Date(p.paid_at))}, ${p.market}, ${p.stripe_session_id}`)]
        : ["No purchase found with this email. Ask the buyer which address they paid with."]),
    "",
    `Refund by ${submittedLabel(due)}, in Stripe. Nothing is refunded automatically.`,
  ]);
}

export interface WithdrawalStore {
  insert(w: Withdrawal, at: Date): Promise<string>;
  /** Statements since `since`, from this address or, without one, from anyone. */
  count(since: Date, email?: string): Promise<number>;
  mark(id: string, column: "notified_at" | "confirmed_at", at: Date): Promise<void>;
  purchases(email: string): Promise<PurchaseMatch[]>;
}

export type WithdrawalAnswer = { ok: true; submitted: string; confirmationSent: boolean } | { ok: false; error: "unavailable" };

/** Statements that may send emails: per address a day, and from everyone in an hour. */
export const MAX_PER_ADDRESS = 3;
export const MAX_PER_HOUR = 40;

/**
 * Records the statement, tells us, then confirms it to the buyer. Every
 * accepted statement gets its own notice and confirmation, repeats included,
 * and no answer depends on an earlier one. `ok: true` only once the notice to
 * us was accepted: a withdrawal nobody will read must not look received.
 * `confirmationSent` only once the buyer's email was; sending again retries it.
 */
export async function withdraw(
  w: Withdrawal,
  deps: { store: WithdrawalStore; send: (to: string, email: Email) => Promise<boolean>; now: Date; log: (message: string) => void },
): Promise<WithdrawalAnswer> {
  const { store, send, now, log } = deps;
  const refused = { ok: false, error: "unavailable" } as const;
  // Written first and counted after, so parallel requests count each other.
  const id = await store.insert(w, now);
  const [mine, all] = await Promise.all([store.count(new Date(now.getTime() - 24 * 36e5), w.email), store.count(new Date(now.getTime() - 36e5))]);
  if (mine > MAX_PER_ADDRESS || all > MAX_PER_HOUR) {
    log("over the limit: no email sent");
    return refused;
  }

  // The times are for our own reading: failing to write one changes nothing for the buyer.
  const mark = (column: "notified_at" | "confirmed_at") => store.mark(id, column, now).catch(() => log(`${column} not stored`));
  const purchases = await store.purchases(w.email).catch(() => null);
  if (!(await send(SUPPORT_EMAIL, noticeEmail(w, now, purchases)))) {
    log("notice not accepted by Resend");
    return refused;
  }
  await mark("notified_at");
  const confirmationSent = await send(w.email, confirmationEmail(w, now)).catch(() => false);
  if (confirmationSent) await mark("confirmed_at");
  else log("confirmation not accepted by Resend");
  return { ok: true, submitted: submittedLabel(now), confirmationSent };
}
