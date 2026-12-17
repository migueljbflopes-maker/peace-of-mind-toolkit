/**
 * Where a visit came from, and the visitor's answer on ad measurement
 * (docs/data-inventory.md 1). Nothing here is sent anywhere by itself:
 * `track()` reads the UTM parameters for Plausible, /preview reads the
 * Meta ids for ad-event, and `attributionForCheckout()` is what
 * `startCheckout()` puts in the Checkout Session metadata.
 *
 * - UTM parameters: local storage, 30 days, last touch wins. No consent
 *   question: campaign labels only, no identifier, read by our own
 *   cookieless analytics.
 * - `fbclid` from an ad click: held in memory only, never stored, until the
 *   visitor answers. "Allow ad measurement" turns it into `fbc`; "Essential
 *   only", a reload or a new tab drops it. It is removed from the address
 *   bar as soon as it is read.
 * - `ad_consent`, `fbp`, `fbc`: local storage, 30 days, and `fbp`/`fbc`
 *   only after "Allow ad measurement".
 */
import { UTM_KEYS, utmOf } from "./events";

export const UTM_STORAGE_KEY = "amiready.attribution.utm.v1";
export const AD_CONSENT_KEY = "amiready.consent.ads.v2";
/** The Google-only answer of C12; it never counts as consent for Meta. */
export const LEGACY_CONSENT_KEY = "amiready.consent.ads.v1";
export const TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const AD_CONSENT_EVENT = "amiready:ad-consent";

const FBCLID = /^[A-Za-z0-9_-]{1,500}$/;
const FBC = /^fb\.1\.\d{13}\.[A-Za-z0-9_-]{1,500}$/;
const FBP = /^fb\.1\.\d{13}\.\d{10}$/;

type Utm = Partial<Record<(typeof UTM_KEYS)[number], string>>;
interface ConsentRecord {
  ad_consent: boolean;
  fbp?: string;
  fbc?: string;
  /** Expiry, ms since epoch. */
  exp: number;
}

let clickInMemory: { fbclid: string; atMs: number } | null = null;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the answer is asked again next visit.
  }
}

function remove(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to remove.
  }
}

/** Ten random digits, the first never 0 (Meta's fbp format). */
function tenDigits(): string {
  const [n] = crypto.getRandomValues(new Uint32Array(1));
  return String(1_000_000_000 + (n % 9_000_000_000));
}

export function formatFbp(nowMs: number, digits: string = tenDigits()): string {
  return `fb.1.${Math.floor(nowMs)}.${digits}`;
}

export function formatFbc(fbclid: string, nowMs: number): string | null {
  return FBCLID.test(fbclid) ? `fb.1.${Math.floor(nowMs)}.${fbclid}` : null;
}

/**
 * Runs once when the app starts: keeps the UTM parameters, holds an fbclid
 * in memory (or turns it into fbc straight away if the visitor already
 * allowed ad measurement) and takes it out of the address bar.
 */
export function captureVisit(href: string = window.location.href, nowMs: number = Date.now()) {
  const utm = utmOf(href);
  if (Object.keys(utm).length) write(UTM_STORAGE_KEY, { utm, exp: nowMs + TTL_MS });

  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return;
  }
  const fbclid = url.searchParams.get("fbclid")?.trim() ?? "";
  if (!url.searchParams.has("fbclid")) return;
  if (FBCLID.test(fbclid)) {
    clickInMemory = { fbclid, atMs: nowMs };
    const record = consentRecord(nowMs);
    if (record?.ad_consent) saveConsent(true, nowMs);
  }
  url.searchParams.delete("fbclid");
  try {
    if (typeof window !== "undefined" && window.location.href === href) {
      window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // The address bar keeps it; nothing is stored either way.
  }
}

/** The UTM parameters of the last campaign visit in the past 30 days. */
export function storedUtm(nowMs: number = Date.now()): Utm {
  const record = read<{ utm?: Utm; exp?: number }>(UTM_STORAGE_KEY);
  if (!record || typeof record.exp !== "number" || record.exp <= nowMs) return {};
  const clean: Utm = {};
  for (const key of UTM_KEYS) {
    const v = record.utm?.[key];
    if (typeof v === "string" && v) clean[key] = v;
  }
  return clean;
}

function consentRecord(nowMs: number): ConsentRecord | null {
  const r = read<ConsentRecord>(AD_CONSENT_KEY);
  if (!r || typeof r.ad_consent !== "boolean" || typeof r.exp !== "number" || r.exp <= nowMs) return null;
  return r;
}

/** true: allowed; false: essential only; null: not answered (or the answer is older than 30 days). */
export function adConsent(nowMs: number = Date.now()): boolean | null {
  return consentRecord(nowMs)?.ad_consent ?? null;
}

function saveConsent(granted: boolean, nowMs: number) {
  if (!granted) {
    write(AD_CONSENT_KEY, { ad_consent: false, exp: nowMs + TTL_MS });
    clickInMemory = null;
    return;
  }
  const previous = consentRecord(nowMs);
  const fbp = previous?.fbp && FBP.test(previous.fbp) ? previous.fbp : formatFbp(nowMs);
  const fresh = clickInMemory ? formatFbc(clickInMemory.fbclid, clickInMemory.atMs) : null;
  const fbc = fresh ?? (previous?.fbc && FBC.test(previous.fbc) ? previous.fbc : undefined);
  clickInMemory = null;
  write(AD_CONSENT_KEY, { ad_consent: true, fbp, ...(fbc ? { fbc } : {}), exp: nowMs + TTL_MS } satisfies ConsentRecord);
}

/** The visitor's answer on the banner. Tells the page, so /preview can send ViewContent at once. */
export function setAdConsent(granted: boolean, nowMs: number = Date.now()) {
  saveConsent(granted, nowMs);
  remove(LEGACY_CONSENT_KEY);
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(AD_CONSENT_EVENT, { detail: { granted } }));
}

/** fbp and fbc for ad-event, only while consent holds. */
export function adIds(nowMs: number = Date.now()): { fbp: string; fbc?: string } | null {
  const r = consentRecord(nowMs);
  if (!r?.ad_consent || !r.fbp || !FBP.test(r.fbp)) return null;
  return { fbp: r.fbp, ...(r.fbc && FBC.test(r.fbc) ? { fbc: r.fbc } : {}) };
}

export interface CheckoutAttribution {
  ad_consent: boolean;
  fbc?: string;
  fbp?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
}

/** What the Checkout Session metadata gets: the answer, the four UTM fields, and the Meta ids only with consent. */
export function attributionForCheckout(nowMs: number = Date.now()): CheckoutAttribution {
  const utm = storedUtm(nowMs);
  const ids = adIds(nowMs);
  const out: CheckoutAttribution = { ad_consent: !!ids };
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const) if (utm[key]) out[key] = utm[key];
  if (ids) {
    out.fbp = ids.fbp;
    if (ids.fbc) out.fbc = ids.fbc;
  }
  return out;
}

/** For tests: forget the click held in memory. */
export function resetMemoryForTests() {
  clickInMemory = null;
}
