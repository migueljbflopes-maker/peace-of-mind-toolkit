import { init, track as send } from "@plausible-analytics/tracker";
import { getMarket } from "@/funnel/markets";
import { MARKET_PRICES } from "@/config/pricing";
import { analyticsReferrer, analyticsUrl, utmOf, type TrackedEvent, type TrackedEvents } from "./events";
import { loadAdsConsent, trackAdsConversion } from "./googleAds";
import { currentAngle, rememberAngle } from "./angle";
import { captureVisit } from "./attribution";

/**
 * Funnel measurement (C12, BOARD_DECISIONS section 6). Plausible: no
 * cookies, no personal data; page path, event name, UTM parameters, the
 * market and the banner angle only (docs/data-inventory.md). Off when VITE_PLAUSIBLE_DOMAIN is
 * empty, and Plausible itself ignores localhost, so tests send nothing.
 */
const UTM_STORAGE_KEY = "amiready.analytics.utm.v1";
let started = false;
let enabled = false;

function storedUtm(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(UTM_STORAGE_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

function rememberUtm(href: string) {
  const utm = utmOf(href);
  if (!Object.keys(utm).length) return;
  try {
    sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utm));
  } catch {
    // Not kept for later pages; harmless.
  }
}

export function startAnalytics(domain: string | undefined = import.meta.env.VITE_PLAUSIBLE_DOMAIN) {
  if (started || typeof window === "undefined") return;
  started = true;
  rememberUtm(window.location.href);
  // The 30-day copy for the checkout, and the ad click id (memory only).
  // Plausible's page URLs keep the UTM of this tab's visit only, so a
  // later direct visit is not counted as the campaign's.
  captureVisit(window.location.href);
  rememberAngle(window.location.search);
  if (domain?.trim()) {
    enabled = true;
    init({
      domain: domain.trim(),
      autoCapturePageviews: true,
      bindToWindow: false,
      logging: false,
      customProperties: () => withAngle({ market: getMarket().id }),
      transformRequest: (payload) => cleanPayload(payload, window.location.origin),
    });
  }
  loadAdsConsent();
}

/** Adds the banner angle of this visit, if there is one (C15e). */
function withAngle<P extends Record<string, string | number>>(props: P): P & { angle?: string } {
  const angle = currentAngle();
  return angle ? { ...props, angle } : props;
}

/** Plausible's request with the page URL and referrer stripped of ids and tokens. */
export function cleanPayload<P extends { u: string; r?: string | null }>(payload: P, ownOrigin: string): P {
  return { ...payload, u: analyticsUrl(payload.u, storedUtm()), r: analyticsReferrer(payload.r, ownOrigin) };
}

type Listener = (event: TrackedEvent, props: Record<string, string | number>) => void;
const listeners = new Set<Listener>();

/** For tests: hears every tracked event with its final properties. */
export function onTrack(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Events that only say a page opened. Sent as non-interactive: otherwise
 * every landing counts as an engaged visit and the bounce rate reads ~0 %.
 */
const PAGE_VIEW_EVENTS: ReadonlySet<TrackedEvent> = new Set<TrackedEvent>(["landing_view", "continuity_view", "offer_viewed"]);

export function track<E extends TrackedEvent>(event: E, ...[props]: TrackedEvents[E] extends Record<string, never> ? [] : [TrackedEvents[E]]) {
  const market = getMarket();
  const all: Record<string, string | number> = withAngle({ ...(props ?? {}), market: market.id });
  for (const listener of listeners) listener(event, all);
  // The same event inside this page only, for browser tests and a local
  // debugging session. Nothing here leaves the browser.
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("amiready:track", { detail: { event, props: all } }));
  try {
    if (event === "purchase") {
      // Plausible gets `purchase` from red-folder-webhook only, once per paid
      // session and even when the buyer never reaches /success; sending it
      // here as well would count each sale twice. Google Ads still hears it
      // here, after consent.
      const price = MARKET_PRICES[market.id];
      trackAdsConversion(price.amount, price.currency);
    } else if (enabled) {
      send(event, { props: all, interactive: !PAGE_VIEW_EVENTS.has(event) });
    }
  } catch {
    // Analytics never breaks the page.
  }
}
