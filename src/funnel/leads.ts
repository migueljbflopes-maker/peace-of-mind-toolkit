import { supabase } from "@/integrations/supabase/client";

import type { MarketId } from "@/config/pricing";
import { MARKET_PRICES } from "@/config/pricing";

/**
 * The one funnel module allowed to reach the server (CLAUDE.md, conversion
 * sprint privacy rule). It sends exactly what docs/data-inventory.md lists:
 * for the supply list email, email, country, household size and market; to
 * open the checkout, the market and the price shown. Nothing else from the
 * funnel leaves the browser.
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
export async function startCheckout(market: MarketId): Promise<{ ok: true; url: string } | { ok: false }> {
  const price = MARKET_PRICES[market];
  try {
    const { data, error } = await supabase.functions.invoke("create-red-folder-checkout", {
      body: { market, amount: price.amount, currency: price.currency },
    });
    const url = (data as { url?: unknown } | null)?.url;
    if (error || typeof url !== "string" || !url.startsWith("https://")) return { ok: false };
    return { ok: true, url };
  } catch {
    return { ok: false };
  }
}
