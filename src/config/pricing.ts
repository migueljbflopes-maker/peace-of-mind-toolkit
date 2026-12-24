/**
 * The one place the app gets the Red Folder price it shows
 * (docs/BOARD_DECISIONS.md section 4; CLAUDE.md "One price source").
 *
 * - Shown price: VITE_RED_FOLDER_PRICE_EUR at build time, default 29. Moving
 *   to €39 in week 2 is a build variable plus a new Stripe Price, not a code
 *   change.
 * - Charged price: the Stripe Price behind the market's secret
 *   (STRIPE_PRICE_ID_NL, _UK, _US). Both must change together: the checkout
 *   function refuses to open a payment whose Stripe price differs from the
 *   price this page showed (C10).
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

// ---- Red Folder price per market (C9b) ---------------------------------

/** The three markets the funnel sells in (src/funnel/markets). */
export type MarketId = "nl" | "uk" | "us";

export interface MarketPrice {
  currency: "EUR" | "GBP" | "USD";
  /** Whole units of the currency. */
  amount: number;
  /** As shown: the currency sign and the amount. */
  label: string;
  /**
   * The edge-function secret holding the Stripe Price that is charged.
   * The shown amount and that Price must change together.
   */
  stripePriceSecret: "STRIPE_PRICE_ID_NL" | "STRIPE_PRICE_ID_UK" | "STRIPE_PRICE_ID_US";
}

function parseWhole(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || value > 999) {
    throw new Error(`${name} must be a whole number, got "${raw}"`);
  }
  return value;
}

const PRICE_GBP = parseWhole(import.meta.env.VITE_RED_FOLDER_PRICE_GBP, 25, "VITE_RED_FOLDER_PRICE_GBP");
const PRICE_USD = parseWhole(import.meta.env.VITE_RED_FOLDER_PRICE_USD, 29, "VITE_RED_FOLDER_PRICE_USD");

/**
 * Each market charges the Stripe Price in its secret; the server picks it
 * (supabase/functions/create-red-folder-checkout).
 */
export const MARKET_PRICES: Record<MarketId, MarketPrice> = {
  nl: { currency: "EUR", amount: PRICE_EUR, label: PRICE_LABEL, stripePriceSecret: "STRIPE_PRICE_ID_NL" },
  uk: { currency: "GBP", amount: PRICE_GBP, label: `£${PRICE_GBP}`, stripePriceSecret: "STRIPE_PRICE_ID_UK" },
  us: { currency: "USD", amount: PRICE_USD, label: `$${PRICE_USD}`, stripePriceSecret: "STRIPE_PRICE_ID_US" },
};

/**
 * The yearly continuity offer asked about on /success (BOARD_DECISIONS 3.5,
 * survey question 2). A smoke test: nothing is sold at this price.
 */
export const CONTINUITY_PRICE_LABEL: Record<MarketId, string> = { nl: "€49", uk: "£49", us: "$49" };

/** The printed binder asked about on the pay-first landing: a planned price, nothing is sold at it. */
export const PRINTED_BINDER_PRICE_LABEL = "€59";

/**
 * The legacy /riskfunnel wallet checkout charges a fixed amount set in
 * supabase/functions/create-payment-intent (4900 cents). Its screens show
 * this, so the price shown there and the price charged never differ. It is
 * not the Red Folder price; /riskfunnel is replaced by /start (C4) and is
 * not to be sent paid traffic.
 */
export const LEGACY_RISKFUNNEL_PRICE_EUR = 49;
export const LEGACY_RISKFUNNEL_PRICE_LABEL = `€${LEGACY_RISKFUNNEL_PRICE_EUR}`;
