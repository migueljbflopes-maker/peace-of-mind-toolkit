/**
 * The 11 funnel events of docs/BOARD_DECISIONS.md section 6, with the only
 * properties each may carry. Every event also gets `market` (nl, uk, us).
 * No property may hold an answer from the check or the folder.
 */
export interface FunnelEvents {
  landing_view: Record<string, never>;
  check_started: Record<string, never>;
  check_completed: Record<string, never>;
  builder_section_completed: { n: 1 | 2 | 3 | 4 | 5; skipped?: "true" };
  preview_viewed: Record<string, never>;
  /** `from`: the pay-first landing; absent on /preview. */
  checkout_started: { from?: "landing" | "builder" };
  purchase: { value: number };
  survey_answered: { q: "compiler" | "continuity"; a: "yes" | "no" };
  continuity_view: Record<string, never>;
  continuity_reserve_click: Record<string, never>;
  waitlist_join: Record<string, never>;
}

export type FunnelEvent = keyof FunnelEvents;

export const FUNNEL_EVENTS: readonly FunnelEvent[] = [
  "landing_view",
  "check_started",
  "check_completed",
  "builder_section_completed",
  "preview_viewed",
  "checkout_started",
  "purchase",
  "survey_answered",
  "continuity_view",
  "continuity_reserve_click",
  "waitlist_join",
];

/**
 * Events outside the paid funnel (SEO_MASTERPLAN S2.11): the organic guides.
 * Same rules as the funnel events: `market` is added, nothing else is
 * personal. `slug` names the guide, never anything the reader typed.
 */
export interface OrganicEvents {
  guide_cta_click: { slug: string };
}

/**
 * The pay-first landing (Board #3, 2026-12-24). Same rules: no answer, not
 * even the number of people chosen in the hero, is ever a property.
 */
export interface OfferEvents {
  /** The free check was used: opened from the hero, a line ticked, or the shopping list shown. */
  list_opened: Record<string, never>;
  /** A buy button of the page was pressed and the payment panel opened. */
  buy_opened: Record<string, never>;
  /** The example alert was answered; never which answer. */
  alert_tried: Record<string, never>;
  /** Back from Stripe without paying: one tap, one of four fixed reasons. */
  cancel_reason: { a: "price" | "see_first" | "method" | "later" };
  /** The buy box was at least half on screen for a second. */
  offer_viewed: Record<string, never>;
  /** The buy button was pressed (on /preview outside NL, before the consent box is checked). */
  buy_clicked: { from: "landing" | "builder" | "preview" };
  /** /build: the first of the four questions was answered; never which answer. */
  build_started: Record<string, never>;
  /** /build: all four are answered and the finished pages are shown. */
  build_done: Record<string, never>;
  /** "I'd buy the printed one": a count of interest, no contact details. */
  printed_interest: Record<string, never>;
}

export type TrackedEvents = FunnelEvents & OrganicEvents & OfferEvents;
export type TrackedEvent = keyof TrackedEvents;

/** UTM parameters kept from the landing URL for the rest of the visit. */
export const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;

/**
 * The URL Plausible sees: path and the visit's UTM parameters only. Any
 * other query (a Stripe session id, an unlock token) and the hash are
 * dropped, so they never reach analytics.
 */
export function analyticsUrl(href: string, utm: Record<string, string>): string {
  const url = new URL(href);
  const query = new URLSearchParams();
  for (const key of UTM_KEYS) {
    const value = cleanUtmValue(url.searchParams.get(key) ?? utm[key]);
    if (value) query.set(key, value);
  }
  const q = query.toString();
  return `${url.origin}${url.pathname}${q ? `?${q}` : ""}`;
}

/**
 * The referrer Plausible sees: none for our own pages (a same-site
 * referrer can be /unlock?token=... or /success?session_id=...), and only
 * the origin for another site.
 */
export function analyticsReferrer(referrer: string | null | undefined, ownOrigin: string): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    return url.origin === ownOrigin ? null : url.origin;
  } catch {
    return null;
  }
}

/** A UTM value, capped, and dropped if it looks like an email address. */
function cleanUtmValue(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.includes("@")) return null;
  return value.slice(0, 200);
}

/** The UTM parameters of `href`, if it has any. */
export function utmOf(href: string): Record<string, string> {
  const params = new URL(href).searchParams;
  const utm: Record<string, string> = {};
  for (const key of UTM_KEYS) {
    const value = cleanUtmValue(params.get(key));
    if (value) utm[key] = value;
  }
  return utm;
}
