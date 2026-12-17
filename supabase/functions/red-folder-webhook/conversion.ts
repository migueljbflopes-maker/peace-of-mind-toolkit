/**
 * Purchase measurement after a Red Folder is delivered
 * (_shared/adMeasurement.ts, docs/data-inventory.md 1), without Deno or
 * Supabase so Vitest tests it.
 *
 * - Plausible `purchase`: always, with the visit's UTM parameters and the
 *   amount and currency Stripe charged.
 * - Meta `Purchase`: only when the buyer allowed ad measurement
 *   (`metadata.ad_consent === "true"`) and META_PIXEL_ID and META_CAPI_TOKEN
 *   are set.
 *
 * Once per session: `claim()` sets purchases.conversion_reported_at where it
 * is empty, and only the call that set it sends. Nothing here throws: a
 * failed claim or send is logged without buyer data and the webhook answers
 * Stripe exactly as it would have without measurement.
 */
import type { MarketId } from "../_shared/redFolder.ts";
import {
  adConsentOf,
  metaConfig,
  plausibleConfig,
  plausiblePurchase,
  purchaseEvent,
  sendCapi,
  sendPlausible,
  type PurchaseSession,
} from "../_shared/adMeasurement.ts";

export interface ConversionDeps {
  /** True only for the one call that set conversion_reported_at. */
  claim: () => Promise<boolean>;
  env: (name: string) => string | undefined;
  fetch: (input: string, init: RequestInit) => Promise<Response>;
  now: () => number;
  log: (message: string) => void;
}

export interface ConversionReport {
  claimed: boolean;
  /** null: not attempted (not configured, or no consent for Meta). */
  plausible: boolean | null;
  meta: boolean | null;
}

export async function reportConversion(session: PurchaseSession, market: MarketId, deps: ConversionDeps): Promise<ConversionReport> {
  let claimed = false;
  try {
    claimed = await deps.claim();
  } catch (error) {
    deps.log(`conversion claim failed: ${error instanceof Error ? error.message : "unknown"}`);
  }
  if (!claimed) return { claimed: false, plausible: null, meta: null };

  const report: ConversionReport = { claimed: true, plausible: null, meta: null };
  const plausible = plausibleConfig(deps.env);
  const meta = adConsentOf(session) ? metaConfig(deps.env) : null;
  const sends: Promise<void>[] = [];
  if (plausible) {
    sends.push(
      sendPlausible(deps.fetch, plausiblePurchase(plausible, session, market)).then((ok) => {
        report.plausible = ok;
      }),
    );
  }
  if (meta) {
    sends.push(
      purchaseEvent(session, deps.now())
        .then((event) => sendCapi(deps.fetch, meta, event))
        .then((ok) => {
          report.meta = ok;
        }),
    );
  }
  await Promise.all(sends).catch(() => undefined);
  if (report.plausible === false) deps.log("Plausible did not record the purchase");
  if (report.meta === false) deps.log("Meta did not accept the Purchase event");
  return report;
}

/** The claim over a Supabase client with the service role. */
// deno-lint-ignore no-explicit-any
export function claimConversion(db: { from(table: string): any }, sessionId: string): () => Promise<boolean> {
  return async () => {
    const { data, error } = await db
      .from("purchases")
      .update({ conversion_reported_at: new Date().toISOString() })
      .eq("stripe_session_id", sessionId)
      .is("conversion_reported_at", null)
      .select("id");
    if (error) throw new Error(error.message);
    return !!data?.length;
  };
}
