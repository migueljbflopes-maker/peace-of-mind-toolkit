import { describe, expect, it, vi } from "vitest";
import { handleAdEvent, memoryRateLimiter, parseAdEvent, type AdEventDeps } from "./handler.ts";

const FBP = "fb.1.1766000000123.1234567890";
const FBC = "fb.1.1766000000123.IwAR0abc";
const NOW = 1_766_000_000_999;
const SITE = "https://am-i-ready.com";
const SECRETS = { APP_URL: SITE, META_PIXEL_ID: "123456789012345", META_CAPI_TOKEN: "token-x" };
const CORS = { "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };

function deps(env: Record<string, string> = SECRETS, allow: AdEventDeps["allow"] = () => true) {
  const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
  return { fetch, deps: { env: (n: string) => env[n], fetch, now: () => NOW, allow, cors: CORS } satisfies AdEventDeps };
}

function post(body: unknown, headers: Record<string, string> = {}) {
  return new Request("https://x.supabase.co/functions/v1/ad-event", {
    method: "POST",
    headers: { origin: SITE, "content-type": "text/plain", "user-agent": "Mozilla/5.0 Phone", "cf-connecting-ip": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const sentBody = (fetch: ReturnType<typeof vi.fn>) => JSON.parse(fetch.mock.calls[0][1].body as string);

describe("allowlist and payload", () => {
  it("accepts only ViewContent and InitiateCheckout", () => {
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP })).not.toBeNull();
    expect(parseAdEvent({ event_name: "InitiateCheckout", event_id: "evt-12345678", fbp: FBP, value: 29, currency: "EUR" })).not.toBeNull();
    for (const name of ["Purchase", "Lead", "PageView", "viewcontent", ""]) {
      expect(parseAdEvent({ event_name: name, event_id: "evt-12345678", fbp: FBP }), name).toBeNull();
    }
  });

  it("refuses any key outside the six it knows, so no folder field can ride along", () => {
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP, name: "Jansen" })).toBeNull();
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP, url: "https://am-i-ready.com/folder" })).toBeNull();
  });

  it("requires a valid fbp (no consent, no fbp) and a well-formed fbc and id", () => {
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678" })).toBeNull();
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: "x" })).toBeNull();
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP, fbc: "fb.1.x" })).toBeNull();
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "<script>", fbp: FBP })).toBeNull();
  });

  it("requires value and currency on InitiateCheckout only", () => {
    expect(parseAdEvent({ event_name: "InitiateCheckout", event_id: "evt-12345678", fbp: FBP })).toBeNull();
    expect(parseAdEvent({ event_name: "InitiateCheckout", event_id: "evt-12345678", fbp: FBP, value: 29, currency: "JPY" })).toBeNull();
    expect(parseAdEvent({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP, value: 29, currency: "EUR" })).toBeNull();
  });
});

describe("ad-event", () => {
  it("sends ViewContent to the Meta CAPI with our page URL, the visitor's IP and user agent, fbc and fbp", async () => {
    const { fetch, deps: d } = deps();
    const res = await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP, fbc: FBC }), d);
    expect(res.status).toBe(204);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe("https://graph.facebook.com/v22.0/123456789012345/events");
    expect(sentBody(fetch)).toEqual({
      access_token: "token-x",
      data: [
        {
          event_name: "ViewContent",
          event_time: 1_766_000_000,
          event_id: "evt-12345678",
          action_source: "website",
          event_source_url: "https://am-i-ready.com/preview",
          user_data: { fbp: FBP, fbc: FBC, client_ip_address: "203.0.113.9", client_user_agent: "Mozilla/5.0 Phone" },
        },
      ],
    });
  });

  it("takes the IP from X-Forwarded-For when Cloudflare's header is missing", async () => {
    const { fetch, deps: d } = deps();
    await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }, { "cf-connecting-ip": "", "x-forwarded-for": "198.51.100.4, 10.0.0.1" }), d);
    expect(sentBody(fetch).data[0].user_data.client_ip_address).toBe("198.51.100.4");
  });

  it("sends InitiateCheckout with value and currency", async () => {
    const { fetch, deps: d } = deps();
    await handleAdEvent(post({ event_name: "InitiateCheckout", event_id: "evt-12345678", fbp: FBP, value: 25, currency: "gbp" }), d);
    expect(sentBody(fetch).data[0].custom_data).toEqual({ value: 25, currency: "GBP" });
  });

  it("includes test_event_code only when the secret is set", async () => {
    const a = deps();
    await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }), a.deps);
    expect(sentBody(a.fetch)).not.toHaveProperty("test_event_code");
    const b = deps({ ...SECRETS, META_TEST_EVENT_CODE: "TEST4242" });
    await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }), b.deps);
    expect(sentBody(b.fetch).test_event_code).toBe("TEST4242");
  });

  it("sends nothing without the pixel id or token, and still answers 204", async () => {
    const { fetch, deps: d } = deps({ APP_URL: SITE });
    expect((await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }), d)).status).toBe(204);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("refuses another origin, a bad body, a big body and other methods, without calling Meta", async () => {
    const { fetch, deps: d } = deps();
    const ok = { event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP };
    expect((await handleAdEvent(post(ok, { origin: "https://evil.test" }), d)).status).toBe(403);
    expect((await handleAdEvent(post("not json"), d)).status).toBe(400);
    expect((await handleAdEvent(post({ ...ok, event_name: "Purchase" }), d)).status).toBe(400);
    expect((await handleAdEvent(post("x".repeat(3000)), d)).status).toBe(413);
    expect((await handleAdEvent(new Request("https://x.test", { method: "GET" }), d)).status).toBe(405);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers a CORS preflight for our site only, with 200 and the headers index.ts declares", async () => {
    const { deps: d } = deps();
    const res = await handleAdEvent(new Request("https://x.test", { method: "OPTIONS" }), d);
    // 200, like every other function: e2e/backend/functions-boot.spec.ts
    // recognises a booted function by that status and these headers.
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe(SITE);
    expect(res.headers.get("access-control-allow-headers")).toBe("content-type");
    expect(res.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
  });

  it("answers 204 even when Meta fails or hangs up", async () => {
    const { deps: d } = deps();
    d.fetch = vi.fn().mockRejectedValue(new Error("network"));
    expect((await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }), d)).status).toBe(204);
  });

  it("rate-limits per address, in memory", async () => {
    const allow = memoryRateLimiter(2, 60_000);
    expect([allow("a", 0), allow("a", 1), allow("a", 2), allow("b", 2), allow("a", 60_001)]).toEqual([true, true, false, true, true]);
    const { fetch, deps: d } = deps(SECRETS, () => false);
    expect((await handleAdEvent(post({ event_name: "ViewContent", event_id: "evt-12345678", fbp: FBP }), d)).status).toBe(429);
    expect(fetch).not.toHaveBeenCalled();
  });
});
