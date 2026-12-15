/**
 * Google Ads conversion on `purchase` (BOARD_DECISIONS section 6). gtag sets
 * cookies, so it loads only after the visitor accepts in the consent
 * banner, and only when VITE_GOOGLE_ADS_CONVERSION ("AW-123/abc") is set.
 * Without it there is no banner and no Google request at all.
 */
export const ADS_CONSENT_KEY = "amiready.consent.ads.v1";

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
  try {
    const v = localStorage.getItem(ADS_CONSENT_KEY);
    return v === "granted" || v === "denied" ? v : null;
  } catch {
    return null;
  }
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

export function setAdsConsent(choice: "granted" | "denied") {
  try {
    localStorage.setItem(ADS_CONSENT_KEY, choice);
  } catch {
    // Asked again next visit.
  }
  const id = adsConversionId();
  if (id && choice === "granted") loadGtag(id.tagId, bareLocation());
}

export function trackAdsConversion(value: number, currency: string) {
  const id = adsConversionId();
  if (!id || adsConsent() !== "granted") return;
  loadGtag(id.tagId, bareLocation());
  window.gtag?.("event", "conversion", { send_to: id.sendTo, value, currency, page_location: bareLocation(), page_referrer: "" });
}
