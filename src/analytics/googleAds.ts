import { AD_CONSENT_KEY, adConsent, setAdConsent } from "./attribution";

/**
 * Google Ads conversion on `purchase` (BOARD_DECISIONS section 6). gtag sets
 * cookies, so it loads only after the visitor chooses "Allow ad
 * measurement" on the one consent banner (src/analytics/attribution.ts),
 * and only when VITE_GOOGLE_ADS_CONVERSION ("AW-123/abc") is set. Without
 * it no Google request is made at all.
 */
export const ADS_CONSENT_KEY = AD_CONSENT_KEY;

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

export function adsConversionId(raw: string | undefined = import.meta.env.VITE_GOOGLE_ADS_CONVERSION): { tagId: string; sendTo: string } | null {
  const value = raw?.trim() ?? "";
  if (!/^AW-\d+\/[\w-]+$/.test(value)) return null;
  return { tagId: value.split("/")[0], sendTo: value };
}

export function adsConsent(): "granted" | "denied" | null {
  const v = adConsent();
  return v === null ? null : v ? "granted" : "denied";
}

let loaded = false;

/**
 * Loads the tag with no automatic page view and with the page URL and
 * referrer replaced by cleaned values, so a Stripe session id or an unlock
 * token in the address bar never reaches Google.
 */
function loadGtag(tagId: string, pageLocation: string) {
  if (loaded || typeof document === "undefined") return;
  loaded = true;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", tagId, { send_page_view: false, page_location: pageLocation, page_referrer: "", allow_enhanced_conversions: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tagId)}`;
  document.head.appendChild(script);
}

/** The page URL without its query or hash. */
function bareLocation(): string {
  return typeof window === "undefined" ? "" : `${window.location.origin}${window.location.pathname}`;
}

/** Loads gtag on start if the visitor accepted before. */
export function loadAdsConsent(pageLocation: string = bareLocation()) {
  const id = adsConversionId();
  if (id && adsConsent() === "granted") loadGtag(id.tagId, pageLocation);
}

/** The banner's answer, for Meta and Google alike. */
export function setAdsConsent(choice: "granted" | "denied") {
  setAdConsent(choice === "granted");
  const id = adsConversionId();
  if (id && choice === "granted") loadGtag(id.tagId, bareLocation());
}

export function trackAdsConversion(value: number, currency: string) {
  const id = adsConversionId();
  if (!id || adsConsent() !== "granted") return;
  loadGtag(id.tagId, bareLocation());
  window.gtag?.("event", "conversion", { send_to: id.sendTo, value, currency, page_location: bareLocation(), page_referrer: "" });
}
