import { supabase } from "@/integrations/supabase/client";

import type { MarketId } from "@/config/pricing";
import { MARKET_PRICES } from "@/config/pricing";
import { attributionForCheckout } from "@/analytics/attribution";

/**
 * The one funnel module allowed to reach the server (CLAUDE.md, conversion
 * sprint privacy rule). It sends exactly what docs/data-inventory.md lists:
 * for the supply list email, email, country, household size and market; to
 * open the checkout, the market, the price shown and the visit's attribution
 * (ad_consent, the UTM parameters, and fbc and fbp only after "Allow ad
 * measurement"); for ad measurement after that choice, the ad-event body
 * built by src/analytics/adEvent.ts. Nothing else from the funnel leaves the
 * browser.
 */
export interface LeadInput {
  email: string;
  country: string;
  householdSize: number;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length <= 320 && EMAIL.test(trimmed);
}

export type SupplyListResult = { ok: false } | { ok: true; sent: true } | { ok: true; sent: false; reason: "recent" | "unavailable" };

/**
 * Stores the lead and asks the server to email the generic list for this
 * household size (supabase/functions/send-supply-list). `sent: true` only
 * when the email provider accepted it.
 */
export async function sendSupplyList(lead: LeadInput, market: MarketId): Promise<SupplyListResult> {
  if (!isValidEmail(lead.email)) return { ok: false };
  try {
    const { data, error } = await supabase.functions.invoke("send-supply-list", {
      body: { email: lead.email.trim(), country: lead.country, householdSize: lead.householdSize, market },
    });
    const answer = data as { ok?: unknown; sent?: unknown; reason?: unknown } | null;
    if (error || answer?.ok !== true) return { ok: false };
    if (answer.sent === true) return { ok: true, sent: true };
    return { ok: true, sent: false, reason: answer.reason === "recent" ? "recent" : "unavailable" };
  } catch {
    return { ok: false };
  }
}

/**
 * Asks the server for a Stripe Checkout URL for the Red Folder in this
 * market. It sends the market and the price the page showed, so the server
 * refuses a payment for any other amount; Stripe collects the email on its
 * own page.
 */
export async function startCheckout(
  market: MarketId,
  { consent = false, from }: { consent?: boolean; from?: "landing" } = {},
): Promise<{ ok: true; url: string } | { ok: false }> {
  const price = MARKET_PRICES[market];
  try {
    // `consent`: the buyer ticked the immediate-delivery box (UK and US; NL has none).
    // `from`: which of our two pages opened the payment, so cancelling returns there.
    const { data, error } = await supabase.functions.invoke("create-red-folder-checkout", {
      // `attribution`: where the visit came from, for purchase measurement
      // (src/analytics/attribution.ts). Never anything from the check or the folder.
      body: { market, amount: price.amount, currency: price.currency, consent, ...(from ? { from } : {}), attribution: attributionForCheckout() },
    });
    const url = (data as { url?: unknown } | null)?.url;
    if (error || typeof url !== "string" || !url.startsWith("https://")) return { ok: false };
    return { ok: true, url };
  } catch {
    return { ok: false };
  }
}

/**
 * Sends a buyer's withdrawal from /withdraw. `ok` only when the server says
 * our own notice was accepted; `confirmationSent` only when the buyer's was.
 */
export async function withdrawPurchase(w: { name: string; email: string }): Promise<{ ok: true; submitted: string; confirmationSent: boolean } | { ok: false }> {
  try {
    const { data, error } = await supabase.functions.invoke("withdraw-purchase", { body: { name: w.name.trim(), email: w.email.trim() } });
    const answer = data as { ok?: unknown; submitted?: unknown; confirmationSent?: unknown } | null;
    if (error || answer?.ok !== true || typeof answer.submitted !== "string") return { ok: false };
    return { ok: true, submitted: answer.submitted, confirmationSent: answer.confirmationSent === true };
  } catch {
    return { ok: false };
  }
}

/**
 * Posts one ad-measurement event (ViewContent or InitiateCheckout) to our
 * own ad-event function, never to Meta. Fire and forget: text/plain and
 * no-cors make it a simple request with no preflight, and keepalive lets it
 * finish while the page goes on to Stripe. The caller (adEvent.ts) builds
 * the body and only calls this after "Allow ad measurement".
 */
export function postAdEvent(body: Record<string, unknown>): boolean {
  const base = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, "");
  if (!base) return false;
  try {
    void fetch(`${base}/functions/v1/ad-event`, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify(body),
    }).catch(() => undefined);
    return true;
  } catch {
    return false;
  }
}

export type Unlock =
  | {
      ok: true;
      purchaseId: string;
      market: MarketId;
      unlockToken?: string;
      receiptSent: boolean;
      /**
       * Feedback 2026-12-16: free edits and downloads until `editableUntil`
       * (payment + 30 days). A server that does not send `canEdit` yet (an
       * older deploy) is read as "can edit", so no buyer is locked out by
       * a deploy order.
       */
      canEdit: boolean;
      paidAt?: string;
      editableUntil?: string;
    }
  | { ok: false; reason: "not_unlocked" | "unavailable" };

/**
 * Asks the server whether this browser may download the clean PDF
 * (supabase/functions/verify-purchase). The proof is the Stripe Checkout
 * Session id from /success or the unlock token from the email link; the
 * server decides, never this page. Sends nothing else.
 */
export async function verifyPurchase(proof: { sessionId: string } | { token: string }): Promise<Unlock> {
  const body = "sessionId" in proof ? { session_id: proof.sessionId } : { token: proof.token };
  try {
    const { data, error } = await supabase.functions.invoke("verify-purchase", { body });
    const answer = data as {
      ok?: unknown;
      purchaseId?: unknown;
      market?: unknown;
      unlockToken?: unknown;
      receiptSent?: unknown;
      canEdit?: unknown;
      paidAt?: unknown;
      editableUntil?: unknown;
    } | null;
    const date = (v: unknown) => (typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : undefined);
    if (answer?.ok === true && typeof answer.purchaseId === "string") {
      const market: MarketId = answer.market === "uk" || answer.market === "us" ? answer.market : "nl";
      return {
        ok: true,
        purchaseId: answer.purchaseId,
        market,
        receiptSent: answer.receiptSent === true,
        canEdit: answer.canEdit !== false,
        ...(date(answer.paidAt) ? { paidAt: date(answer.paidAt) } : {}),
        ...(date(answer.editableUntil) ? { editableUntil: date(answer.editableUntil) } : {}),
        ...(typeof answer.unlockToken === "string" ? { unlockToken: answer.unlockToken } : {}),
      };
    }
    // A 4xx answer is a definite no; anything else may pass on a retry.
    const status = (error as { context?: { status?: number } } | null)?.context?.status;
    return { ok: false, reason: status && status >= 400 && status < 500 ? "not_unlocked" : "unavailable" };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}

export type SurveyQuestion = "compiler" | "continuity";

/** One click on /success: the purchase id, the question key and yes or no (data-inventory: survey_answers). */
export async function answerSurvey(purchaseId: string, question: SurveyQuestion, answer: "yes" | "no"): Promise<boolean> {
  try {
    const { error } = await supabase.from("survey_answers").insert({ purchase_id: purchaseId, question, answer });
    return !error;
  } catch {
    return false;
  }
}

/** The /continuity waitlist: the email and where it came from, nothing else. */
export async function joinWaitlist(email: string): Promise<boolean> {
  if (!isValidEmail(email)) return false;
  try {
    const { error } = await supabase.from("waitlist").insert({ email: email.trim(), source: "continuity" });
    return !error;
  } catch {
    return false;
  }
}
