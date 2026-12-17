/**
 * ViewContent and InitiateCheckout for the Meta Conversions API, through our
 * own edge function (supabase/functions/ad-event). Imported by /preview only.
 *
 * Sends nothing unless the visitor chose "Allow ad measurement" (the stored
 * fbp exists only then), never from /start or /folder, and never anything
 * from the check or the folder: the body is the event name, a random event
 * id, fbp, fbc and, for InitiateCheckout, the price shown. No Meta script and
 * no request to a Meta domain: the browser only talks to our function.
 * Fire and forget: the page never waits for it and an error is swallowed.
 */
import { MARKET_PRICES, type MarketId } from "@/config/pricing";
import { postAdEvent } from "@/funnel/leads";
import { adIds, AD_CONSENT_EVENT } from "./attribution";
/** Routes that never report anything to an ad platform (the folder is filled there). */
export const BLIND_PATHS = ["/start", "/folder", "/result"];
const VIEW_SENT_KEY = "amiready.ad.viewcontent.v1";

function eventId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function sendAdEvent(name: "ViewContent" | "InitiateCheckout", market?: MarketId): boolean {
  try {
    if (BLIND_PATHS.some((p) => window.location.pathname.startsWith(p))) return false;
    const ids = adIds();
    if (!ids) return false;
    const body: Record<string, unknown> = { event_name: name, event_id: eventId(), fbp: ids.fbp };
    if (ids.fbc) body.fbc = ids.fbc;
    if (name === "InitiateCheckout" && market) {
      body.value = MARKET_PRICES[market].amount;
      body.currency = MARKET_PRICES[market].currency;
    }
    return postAdEvent(body);
  } catch {
    return false;
  }
}

/** ViewContent once per visit (tab), only after consent. */
export function sendViewContentOnce(): boolean {
  try {
    if (sessionStorage.getItem(VIEW_SENT_KEY)) return false;
  } catch {
    // Without session storage it may be sent again on a reload; harmless.
  }
  const sent = sendAdEvent("ViewContent");
  if (sent) {
    try {
      sessionStorage.setItem(VIEW_SENT_KEY, "1");
    } catch {
      // See above.
    }
  }
  return sent;
}

/**
 * On /preview: ViewContent now if consent was given before, or the moment
 * the visitor chooses "Allow ad measurement" on this page. Returns the
 * listener's cleanup.
 */
export function viewContentOnPreview(): () => void {
  sendViewContentOnce();
  const onConsent = (e: Event) => {
    if ((e as CustomEvent<{ granted?: boolean }>).detail?.granted) sendViewContentOnce();
  };
  window.addEventListener(AD_CONSENT_EVENT, onConsent);
  return () => window.removeEventListener(AD_CONSENT_EVENT, onConsent);
}
