/**
 * The input of send-supply-list, checked without Deno or Supabase so Vitest
 * tests it. Exactly what docs/data-inventory.md lists for `leads`, plus the
 * market for the units: no other answer from the household check.
 */
import { isEmail, marketOf, type MarketId } from "../_shared/redFolder.ts";

export interface SupplyListRequest {
  email: string;
  country: string;
  householdSize: number;
  market: MarketId;
}

export function parseSupplyListRequest(body: unknown): SupplyListRequest | null {
  const b = body as Record<string, unknown> | null;
  const email = typeof b?.email === "string" ? b.email.trim() : "";
  if (!isEmail(email)) return null;
  if (typeof b?.country !== "string" || !/^[A-Z]{2}$/.test(b.country)) return null;
  const size = b.householdSize;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1 || size > 12) return null;
  return { email, country: b.country, householdSize: size, market: marketOf(b.market) };
}

/** One list per address per day: the form cannot be used to flood an inbox. */
export const RESEND_AFTER_MS = 24 * 60 * 60 * 1000;
