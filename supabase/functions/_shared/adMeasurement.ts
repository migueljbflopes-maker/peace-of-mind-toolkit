/**
 * Purchase and ad measurement, server side (docs/data-inventory.md 1).
 *
 * Two layers, both sent from our edge functions and never from the browser:
 *
 * 1. Plausible: a `purchase` event for every paid Red Folder, with the UTM
 *    parameters of the visit, the amount and the currency. No consent
 *    question: no cookie, no identifier, the same processing as the page
 *    views Plausible already receives.
 * 2. Meta Conversions API: `ViewContent` and `InitiateCheckout` (ad-event)
 *    and `Purchase` (red-folder-webhook), only for a visitor who chose
 *    "Allow ad measurement". There is no Meta script in the browser.
 *
 * Pure apart from `fetch` and Web Crypto, both present in Deno and in
 * Vitest, so every payload is unit-tested. Every send has a timeout and
 * swallows its errors: measurement never blocks a page, a checkout or the
 * delivery of a purchase.
 */
import { isEmail, type MarketId } from "./redFolder.ts";

export const DEFAULT_GRAPH_VERSION = "v22.0";
export const DEFAULT_PLAUSIBLE_HOST = "https://plausible.io";
export const SEND_TIMEOUT_MS = 3000;

/** The only events the browser may ask ad-event to send. */
export const AD_EVENTS = ["ViewContent", "InitiateCheckout"] as const;
export type AdEventName = (typeof AD_EVENTS)[number];

// ---------------------------------------------------------------------------
// Meta click and browser ids
// ---------------------------------------------------------------------------

/** The characters Meta uses in an fbclid; anything else is not one. */
const FBCLID = /^[A-Za-z0-9_-]{1,500}$/;
/** `fb.1.<creation time in ms>.<fbclid>` (Meta's `_fbc` format). */
export const FBC = /^fb\.1\.\d{13}\.[A-Za-z0-9_-]{1,500}$/;
/** `fb.1.<creation time in ms>.<10 random digits>` (Meta's `_fbp` format). */
export const FBP = /^fb\.1\.\d{13}\.\d{10}$/;

export function formatFbc(fbclid: string, nowMs: number): string | null {
  const id = fbclid.trim();
  return FBCLID.test(id) ? `fb.1.${Math.floor(nowMs)}.${id}` : null;
}

/** Ten random digits, the first never 0, so the id always has ten. */
export function randomTenDigits(random: (bytes: Uint32Array) => Uint32Array = (b) => crypto.getRandomValues(b)): string {
  const [n] = random(new Uint32Array(1));
  return String(1_000_000_000 + (n % 9_000_000_000));
}

export function formatFbp(nowMs: number, tenDigits: string = randomTenDigits()): string {
  return `fb.1.${Math.floor(nowMs)}.${tenDigits}`;
}

export const isFbc = (v: unknown): v is string => typeof v === "string" && FBC.test(v);
export const isFbp = (v: unknown): v is string => typeof v === "string" && FBP.test(v);

// ---------------------------------------------------------------------------
// Hashing, amounts, times
// ---------------------------------------------------------------------------

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Meta's normalisation for `em`: trimmed, lower case, then SHA-256. Null for anything that is not an email. */
export async function hashEmail(email: unknown): Promise<string | null> {
  if (typeof email !== "string") return null;
  const normalized = email.trim().toLowerCase();
  return isEmail(normalized) ? sha256Hex(normalized) : null;
}

/** Meta's normalisation for `country`: ISO 3166-1 alpha-2 in lower case, then SHA-256. */
export async function hashCountry(country: unknown): Promise<string | null> {
  if (typeof country !== "string") return null;
  const normalized = country.trim().toLowerCase();
  return /^[a-z]{2}$/.test(normalized) ? sha256Hex(normalized) : null;
}

/**
 * Stripe amounts are in the currency's minor unit. EUR, GBP and USD, the
 * only three we sell in, have two decimals: 2900 → 29, 2550 → 25.5. A 100%
 * coupon gives 0, which is sent as 0; anything that is not a whole,
 * non-negative number of cents is 0 too.
 */
export function toMajorUnits(minor: unknown): number {
  if (typeof minor !== "number" || !Number.isInteger(minor) || minor < 0) return 0;
  return minor / 100;
}

/** The same amount as Plausible's revenue string, always with two decimals ("29.00"). */
export function revenueAmount(minor: unknown): string {
  return toMajorUnits(minor).toFixed(2);
}

/** Meta's `event_time`: Unix time in seconds (10 digits), unlike fbc and fbp, which use milliseconds. */
export function unixSeconds(nowMs: number): number {
  return Math.floor(nowMs / 1000);
}

// ---------------------------------------------------------------------------
// Request facts
// ---------------------------------------------------------------------------

/** The visitor's IP as our edge sees it: Cloudflare's header first, then the first X-Forwarded-For hop. */
export function clientIp(headers: Headers): string | null {
  const candidates = [headers.get("cf-connecting-ip"), headers.get("x-forwarded-for")?.split(",")[0]];
  for (const raw of candidates) {
    const ip = raw?.trim() ?? "";
    if (isIp(ip)) return ip;
  }
  return null;
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isIpv4(value: string): boolean {
  return IPV4.test(value) && value.split(".").every((n) => Number(n) <= 255);
}

/** A plain IPv6 address: hex groups of 1 to 4 digits, at most 8, at most one "::". No port, no dots, no zone. */
function isIpv6(value: string): boolean {
  if (!/^[0-9a-fA-F:]{2,39}$/.test(value)) return false;
  const halves = value.split("::");
  if (halves.length > 2) return false;
  const groups = halves.flatMap((h) => (h ? h.split(":") : []));
  if (groups.some((g) => !/^[0-9a-fA-F]{1,4}$/.test(g))) return false;
  return halves.length === 2 ? groups.length <= 7 : groups.length === 8;
}

function isIp(value: string): boolean {
  return isIpv4(value) || isIpv6(value);
}

/**
 * An IP with its last part removed, for Plausible after a purchase: the last
 * IPv4 block becomes 0, an IPv6 address keeps its first 48 bits. It still
 * reads as a household connection (Plausible drops data-centre addresses),
 * but no longer points to one household.
 */
export function maskIp(ip: string | null | undefined): string | null {
  const value = ip?.trim() ?? "";
  if (isIpv4(value)) return value.split(".").slice(0, 3).concat("0").join(".");
  // 6to4 (2002::/16) carries a whole IPv4 address in bits 16 to 48: dropped.
  if (!isIpv6(value) || value.startsWith("::") || /^2002:/i.test(value)) return null;
  const [head] = value.split("::");
  const first = head.split(":").slice(0, 3);
  while (first.length < 3) first.push("0");
  return `${first.join(":")}::`;
}

/** A user agent as we keep or forward it: printable ASCII, at most 400 characters. */
export function cleanUserAgent(ua: unknown): string | null {
  if (typeof ua !== "string") return null;
  const value = ua.replace(/[^\x20-\x7E]/g, "").trim().slice(0, 400);
  return value || null;
}

// ---------------------------------------------------------------------------
// Attribution carried from the browser to the Checkout Session metadata
// ---------------------------------------------------------------------------

export const UTM_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
export type UtmField = (typeof UTM_FIELDS)[number];

/** Same rule as the browser (src/analytics/events.ts): no email address, at most 200 characters. */
export function cleanUtm(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim().slice(0, 200);
  if (!v || v.includes("@") || [...v].some((c) => c.charCodeAt(0) < 0x20)) return null;
  return v;
}

export interface Attribution {
  ad_consent: boolean;
  fbc?: string;
  fbp?: string;
  utm: Partial<Record<UtmField, string>>;
}

/**
 * What the browser sent as `attribution`, keeping only what is well formed.
 * Without consent, fbc and fbp are dropped even if they were sent.
 */
export function cleanAttribution(raw: unknown): Attribution {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const consent = a.ad_consent === true;
  const utm: Attribution["utm"] = {};
  for (const key of UTM_FIELDS) {
    const v = cleanUtm(a[key]);
    if (v) utm[key] = v;
  }
  return {
    ad_consent: consent,
    ...(consent && isFbc(a.fbc) ? { fbc: a.fbc } : {}),
    ...(consent && isFbp(a.fbp) ? { fbp: a.fbp } : {}),
    utm,
  };
}

/**
 * The Checkout Session metadata for measurement. `ad_consent` and the UTM
 * parameters always; fbc, fbp and the user agent only with consent; the
 * masked IP and user agent for Plausible (`pl_ip`, `pl_ua`) always.
 * Stripe allows 500 characters per value.
 */
export function measurementMetadata(a: Attribution, visitor: { ip: string | null; ua: string | null }): Record<string, string> {
  const ua = cleanUserAgent(visitor.ua);
  const ip = maskIp(visitor.ip);
  const meta: Record<string, string> = { ad_consent: a.ad_consent ? "true" : "false" };
  for (const key of UTM_FIELDS) if (a.utm[key]) meta[key] = a.utm[key]!;
  if (ip) meta.pl_ip = ip;
  if (ua) meta.pl_ua = ua;
  if (a.ad_consent) {
    if (a.fbc) meta.fbc = a.fbc;
    if (a.fbp) meta.fbp = a.fbp;
    if (ua) meta.ua = ua;
  }
  return meta;
}

// ---------------------------------------------------------------------------
// Meta Conversions API
// ---------------------------------------------------------------------------

export interface MetaConfig {
  pixelId: string;
  token: string;
  graphVersion: string;
  testEventCode?: string;
}

/** Read only from the function's secrets. Null when the pixel id or token is missing: nothing is sent to Meta. */
export function metaConfig(env: (name: string) => string | undefined): MetaConfig | null {
  const pixelId = env("META_PIXEL_ID")?.trim() ?? "";
  const token = env("META_CAPI_TOKEN")?.trim() ?? "";
  if (!/^\d{5,25}$/.test(pixelId) || !token) return null;
  const version = env("META_GRAPH_VERSION")?.trim() ?? "";
  const testEventCode = env("META_TEST_EVENT_CODE")?.trim() ?? "";
  return {
    pixelId,
    token,
    graphVersion: /^v\d{1,3}\.\d{1,2}$/.test(version) ? version : DEFAULT_GRAPH_VERSION,
    ...(testEventCode ? { testEventCode } : {}),
  };
}

export interface CapiUserData {
  fbc?: string;
  fbp?: string;
  em?: string[];
  country?: string[];
  client_ip_address?: string;
  client_user_agent?: string;
}

export interface CapiEvent {
  event_name: AdEventName | "Purchase";
  event_time: number;
  event_id: string;
  action_source: "website";
  event_source_url: string;
  user_data: CapiUserData;
  custom_data?: { value: number; currency: string };
}

const SITE = "https://am-i-ready.com";
export const PREVIEW_URL = `${SITE}/preview`;
export const SUCCESS_URL = `${SITE}/success`;

/** ViewContent or InitiateCheckout, as ad-event sends it. The page URL is ours, never the browser's. */
export function browserEvent(p: {
  name: AdEventName;
  eventId: string;
  nowMs: number;
  fbc?: string;
  fbp: string;
  ip: string | null;
  ua: string | null;
  value?: number;
  currency?: string;
}): CapiEvent {
  const user_data: CapiUserData = { fbp: p.fbp };
  if (p.fbc) user_data.fbc = p.fbc;
  if (p.ip) user_data.client_ip_address = p.ip;
  const ua = cleanUserAgent(p.ua);
  if (ua) user_data.client_user_agent = ua;
  const event: CapiEvent = {
    event_name: p.name,
    event_time: unixSeconds(p.nowMs),
    event_id: p.eventId,
    action_source: "website",
    event_source_url: PREVIEW_URL,
    user_data,
  };
  if (p.name === "InitiateCheckout" && typeof p.value === "number" && p.currency) {
    event.custom_data = { value: p.value, currency: p.currency.toUpperCase() };
  }
  return event;
}

/** The Checkout Session fields the Purchase event reads. */
export interface PurchaseSession {
  id: string;
  amount_total?: number | null;
  currency?: string | null;
  created?: number | null;
  customer_details?: { email?: string | null; address?: { country?: string | null } | null } | null;
  metadata?: Record<string, string> | null;
}

/** Whether the buyer allowed ad measurement before paying. */
export function adConsentOf(session: PurchaseSession): boolean {
  return session.metadata?.ad_consent === "true";
}

/** Purchase, as red-folder-webhook sends it: the amount Stripe charged, email and country hashed. */
export async function purchaseEvent(session: PurchaseSession, nowMs: number): Promise<CapiEvent> {
  const meta = session.metadata ?? {};
  const user_data: CapiUserData = {};
  if (isFbc(meta.fbc)) user_data.fbc = meta.fbc;
  if (isFbp(meta.fbp)) user_data.fbp = meta.fbp;
  const em = await hashEmail(session.customer_details?.email);
  if (em) user_data.em = [em];
  const country = await hashCountry(session.customer_details?.address?.country);
  if (country) user_data.country = [country];
  const ua = cleanUserAgent(meta.ua);
  if (ua) user_data.client_user_agent = ua;
  return {
    event_name: "Purchase",
    event_time: unixSeconds(nowMs),
    event_id: session.id,
    action_source: "website",
    event_source_url: SUCCESS_URL,
    user_data,
    custom_data: { value: toMajorUnits(session.amount_total), currency: (session.currency ?? "eur").toUpperCase() },
  };
}

export function capiRequest(cfg: MetaConfig, event: CapiEvent): { url: string; body: Record<string, unknown> } {
  return {
    url: `https://graph.facebook.com/${cfg.graphVersion}/${cfg.pixelId}/events`,
    // The token goes in the body, not the URL, so it never lands in a log line.
    body: { data: [event], access_token: cfg.token, ...(cfg.testEventCode ? { test_event_code: cfg.testEventCode } : {}) },
  };
}

type Fetch = (input: string, init: RequestInit) => Promise<Response>;

/** True only when Meta answered 2xx. Never throws. */
export async function sendCapi(fetchFn: Fetch, cfg: MetaConfig, event: CapiEvent, timeoutMs = SEND_TIMEOUT_MS): Promise<boolean> {
  try {
    const { url, body } = capiRequest(cfg, event);
    const res = await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Plausible Events API
// ---------------------------------------------------------------------------

/**
 * Sent when the checkout did not keep the buyer's user agent. Plausible
 * drops requests whose User-Agent reads as a bot or a server library
 * (Deno, fetch, curl), so this is an ordinary browser string, the same for
 * every buyer, and carries nothing about anyone.
 */
export const PLAUSIBLE_FALLBACK_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export interface PlausibleConfig {
  domain: string;
  host: string;
}

export function plausibleConfig(env: (name: string) => string | undefined): PlausibleConfig | null {
  const domain = env("PLAUSIBLE_DOMAIN")?.trim() ?? "";
  if (!domain) return null;
  const host = (env("PLAUSIBLE_API_HOST")?.trim() || DEFAULT_PLAUSIBLE_HOST).replace(/\/+$/, "");
  return /^https:\/\/[^/\s]+$/.test(host) ? { domain, host } : { domain, host: DEFAULT_PLAUSIBLE_HOST };
}

export interface PlausibleRequest {
  url: string;
  headers: Record<string, string>;
  body: {
    name: "purchase";
    domain: string;
    url: string;
    props: { market: MarketId };
    revenue: { amount: string; currency: string };
  };
}

/** The `purchase` event of a paid session: /success with the visit's UTM parameters, the real amount and currency. */
export function plausiblePurchase(cfg: PlausibleConfig, session: PurchaseSession, market: MarketId): PlausibleRequest {
  const meta = session.metadata ?? {};
  const page = new URL(SUCCESS_URL);
  for (const key of UTM_FIELDS) {
    const v = cleanUtm(meta[key]);
    if (v) page.searchParams.set(key, v);
  }
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": cleanUserAgent(meta.pl_ua) ?? PLAUSIBLE_FALLBACK_UA,
  };
  const ip = maskIp(meta.pl_ip);
  if (ip) {
    headers["X-Forwarded-For"] = ip;
    headers["CF-Connecting-IP"] = ip;
  }
  return {
    url: `${cfg.host}/api/event`,
    headers,
    body: {
      name: "purchase",
      domain: cfg.domain,
      url: page.toString(),
      props: { market },
      revenue: { amount: revenueAmount(session.amount_total), currency: (session.currency ?? "eur").toUpperCase() },
    },
  };
}

/** True only when Plausible accepted and did not mark the event as dropped. Never throws. */
export async function sendPlausible(fetchFn: Fetch, request: PlausibleRequest, timeoutMs = SEND_TIMEOUT_MS): Promise<boolean> {
  try {
    const res = await fetchFn(request.url, {
      method: "POST",
      headers: request.headers,
      body: JSON.stringify(request.body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok && res.headers.get("x-plausible-dropped") !== "1";
  } catch {
    return false;
  }
}
