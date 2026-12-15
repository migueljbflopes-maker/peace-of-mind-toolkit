/**
 * The one place the app gets the Red Folder price it shows
 * (docs/BOARD_DECISIONS.md section 4; CLAUDE.md "One price source").
 *
 * - Shown price: VITE_RED_FOLDER_PRICE_EUR at build time, default 29. Moving
 *   to €39 in week 2 is a build variable plus a new Stripe Price, not a code
 *   change.
 * - Charged price: the Stripe Price behind the STRIPE_PRICE_ID_PREMIUM secret.
 *   Both must change together.
 */

const DEFAULT_PRICE_EUR = 29;

export function parsePriceEur(raw: string | undefined): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_PRICE_EUR;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || value > 999) {
    throw new Error(`VITE_RED_FOLDER_PRICE_EUR must be a whole number of euros, got "${raw}"`);
  }
  return value;
}

export const PRICE_EUR = parsePriceEur(import.meta.env.VITE_RED_FOLDER_PRICE_EUR);

/** "€29" */
export const PRICE_LABEL = `€${PRICE_EUR}`;

/**
 * The legacy /riskfunnel wallet checkout charges a fixed amount set in
 * supabase/functions/create-payment-intent (4900 cents). Its screens show
 * this, so the price shown there and the price charged never differ. It is
 * not the Red Folder price; /riskfunnel is replaced by /start (C4) and is
 * not to be sent paid traffic.
 */
export const LEGACY_RISKFUNNEL_PRICE_EUR = 49;
export const LEGACY_RISKFUNNEL_PRICE_LABEL = `€${LEGACY_RISKFUNNEL_PRICE_EUR}`;
