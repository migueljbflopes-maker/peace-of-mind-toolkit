/**
 * What ad-event does with a request, without Deno.serve, so Vitest tests it.
 * See index.ts for why the function is public.
 */
import {
  AD_EVENTS,
  browserEvent,
  clientIp,
  isFbc,
  isFbp,
  metaConfig,
  sendCapi,
  type AdEventName,
} from "../_shared/adMeasurement.ts";

export const MAX_BODY_BYTES = 2048;
export const RATE_LIMIT = { max: 20, windowMs: 10 * 60 * 1000 };
const ALLOWED_KEYS = new Set(["event_name", "event_id", "fbp", "fbc", "value", "currency"]);
const CURRENCIES = new Set(["eur", "gbp", "usd"]);

export interface AdEventRequest {
  event_name: AdEventName;
  event_id: string;
  fbp: string;
  fbc?: string;
  value?: number;
  currency?: string;
}

/**
 * The body the browser may send, and nothing else: an unknown key, a
 * malformed id or an event outside the allowlist refuses the whole request.
 */
export function parseAdEvent(raw: unknown): AdEventRequest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const b = raw as Record<string, unknown>;
  if (Object.keys(b).some((k) => !ALLOWED_KEYS.has(k))) return null;
  if (!(AD_EVENTS as readonly unknown[]).includes(b.event_name)) return null;
  if (typeof b.event_id !== "string" || !/^[A-Za-z0-9-]{8,64}$/.test(b.event_id)) return null;
  if (!isFbp(b.fbp)) return null;
  if (b.fbc !== undefined && !isFbc(b.fbc)) return null;
  const out: AdEventRequest = { event_name: b.event_name as AdEventName, event_id: b.event_id, fbp: b.fbp };
  if (b.fbc) out.fbc = b.fbc as string;
  if (b.event_name === "InitiateCheckout") {
    if (typeof b.value !== "number" || !Number.isFinite(b.value) || b.value < 0 || b.value > 999) return null;
    if (typeof b.currency !== "string" || !CURRENCIES.has(b.currency.toLowerCase())) return null;
    out.value = b.value;
    out.currency = b.currency;
  } else if (b.value !== undefined || b.currency !== undefined) {
    return null;
  }
  return out;
}

/** A basic per-address limit, in this isolate's memory only: no address is written anywhere. */
export function memoryRateLimiter(max = RATE_LIMIT.max, windowMs = RATE_LIMIT.windowMs) {
  const seen = new Map<string, { count: number; resetAt: number }>();
  return (key: string, nowMs: number): boolean => {
    if (seen.size > 10_000) for (const [k, v] of seen) if (v.resetAt <= nowMs) seen.delete(k);
    const entry = seen.get(key);
    if (!entry || entry.resetAt <= nowMs) {
      seen.set(key, { count: 1, resetAt: nowMs + windowMs });
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}

export interface AdEventDeps {
  env: (name: string) => string | undefined;
  fetch: (input: string, init: RequestInit) => Promise<Response>;
  now: () => number;
  allow: (key: string, nowMs: number) => boolean;
  /** Allowed methods and headers, declared in index.ts like every function's. */
  cors: Record<string, string>;
}

function corsFor(origin: string | null, base: Record<string, string>) {
  return { ...base, "Access-Control-Allow-Origin": origin ?? "null", Vary: "Origin" };
}

/** Our own site's origin, from APP_URL. */
function siteOrigin(env: AdEventDeps["env"]): string | null {
  try {
    return new URL(env("APP_URL") ?? "").origin;
  } catch {
    return null;
  }
}

export async function handleAdEvent(req: Request, deps: AdEventDeps): Promise<Response> {
  const site = siteOrigin(deps.env);
  const cors = corsFor(site, deps.cors);
  const answer = (status: number) => new Response(null, { status, headers: cors });

  if (req.method === "OPTIONS") return answer(200);
  if (req.method !== "POST") return answer(405);
  // Only our own pages may ask. A browser sets Origin itself, so another
  // site's page cannot pretend to be ours; a script outside a browser can,
  // which is why the body, the event list and the rate are limited too.
  if (!site || req.headers.get("origin") !== site) return answer(403);

  const text = await req.text().catch(() => "");
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) return answer(413);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return answer(400);
  }
  const body = parseAdEvent(parsed);
  if (!body) return answer(400);

  const now = deps.now();
  const ip = clientIp(req.headers);
  if (!deps.allow(ip ?? "unknown", now)) return answer(429);

  const cfg = metaConfig(deps.env);
  // Not configured: nothing to send, and the page is told nothing went wrong.
  if (!cfg) return answer(204);

  const event = browserEvent({
    name: body.event_name,
    eventId: body.event_id,
    nowMs: now,
    fbp: body.fbp,
    fbc: body.fbc,
    ip,
    ua: req.headers.get("user-agent"),
    value: body.value,
    currency: body.currency,
  });
  await sendCapi(deps.fetch, cfg, event);
  return answer(204);
}
