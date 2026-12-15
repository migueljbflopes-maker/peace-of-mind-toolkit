import { supabase } from "@/integrations/supabase/client";

/**
 * The one funnel module allowed to reach the server (CLAUDE.md, conversion
 * sprint privacy rule). It sends exactly what docs/data-inventory.md lists:
 * for the `leads` table, email, country and household size; to open the
 * checkout, nothing at all. Nothing else from the funnel leaves the browser.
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

export async function saveLead(lead: LeadInput): Promise<{ ok: true } | { ok: false }> {
  if (!isValidEmail(lead.email)) return { ok: false };
  const { error } = await supabase.from("leads").insert({
    email: lead.email.trim(),
    country: lead.country,
    household_size: lead.householdSize,
  });
  return error ? { ok: false } : { ok: true };
}

/**
 * Asks the server for a Stripe Checkout URL for the Red Folder (price from Stripe). The
 * request carries no data: Stripe collects the email on its own page.
 */
export async function startCheckout(): Promise<{ ok: true; url: string } | { ok: false }> {
  try {
    const { data, error } = await supabase.functions.invoke("create-red-folder-checkout", { body: {} });
    const url = (data as { url?: unknown } | null)?.url;
    if (error || typeof url !== "string" || !url.startsWith("https://")) return { ok: false };
    return { ok: true, url };
  } catch {
    return { ok: false };
  }
}
