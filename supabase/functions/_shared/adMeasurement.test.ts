import { describe, expect, it, vi } from "vitest";
import {
  PLAUSIBLE_FALLBACK_UA,
  browserEvent,
  capiRequest,
  cleanAttribution,
  clientIp,
  formatFbc,
  formatFbp,
  hashCountry,
  hashEmail,
  isFbc,
  isFbp,
  maskIp,
  measurementMetadata,
  metaConfig,
  plausibleConfig,
  plausiblePurchase,
  purchaseEvent,
  randomTenDigits,
  revenueAmount,
  sendCapi,
  sendPlausible,
  toMajorUnits,
  unixSeconds,
  type PurchaseSession,
} from "./adMeasurement.ts";

const SHA_ANA = "8e43ca37701228e74983efdbd0cff5c16b3b1e5d4e29a7c05626d4d25a018e11"; // sha256("ana@example.com")
const SHA_NL = "1843653496800edfd0d30326c82f53b0338ed408468cca4a2f1b52f2f6395fc9"; // sha256("nl")
const NOW = 1_766_000_000_123; // ms
const FBC = "fb.1.1766000000123.IwAR0abc-DEF_123";
const FBP = "fb.1.1766000000123.1234567890";

const env = (vars: Record<string, string>) => (name: string) => vars[name];

describe("em and country", () => {
  it("trims and lower-cases the email before SHA-256", async () => {
    expect(await hashEmail("  Ana@Example.COM ")).toBe(SHA_ANA);
    expect(await hashEmail("ana@example.com")).toBe(SHA_ANA);
  });

  it("hashes nothing that is not an email", async () => {
    expect(await hashEmail("")).toBeNull();
    expect(await hashEmail("not an email")).toBeNull();
    expect(await hashEmail(null)).toBeNull();
  });

  it("lower-cases the ISO-2 country before SHA-256, and drops anything else", async () => {
    expect(await hashCountry("NL")).toBe(SHA_NL);
    expect(await hashCountry(" nl ")).toBe(SHA_NL);
    expect(await hashCountry("NLD")).toBeNull();
    expect(await hashCountry(undefined)).toBeNull();
  });
});

describe("fbc and fbp", () => {
  it("formats fbc as fb.1.<ms>.<fbclid>", () => {
    expect(formatFbc("IwAR0abc-DEF_123", NOW)).toBe(FBC);
    expect(isFbc(FBC)).toBe(true);
  });

  it("refuses an fbclid with characters Meta never uses", () => {
    expect(formatFbc("abc<script>", NOW)).toBeNull();
    expect(formatFbc("", NOW)).toBeNull();
    expect(formatFbc("a".repeat(501), NOW)).toBeNull();
  });

  it("formats fbp as fb.1.<ms>.<10 digits>", () => {
    expect(formatFbp(NOW, "1234567890")).toBe(FBP);
    expect(isFbp(formatFbp(NOW))).toBe(true);
    for (const n of [0, 1, 4_294_967_295]) {
      const digits = randomTenDigits((b) => b.fill(n));
      expect(digits).toMatch(/^[1-9]\d{9}$/);
    }
  });

  it("uses milliseconds in fbc and fbp (13 digits), seconds in event_time (10 digits)", () => {
    expect(FBC.split(".")[2]).toHaveLength(13);
    expect(String(unixSeconds(NOW))).toHaveLength(10);
    expect(unixSeconds(NOW)).toBe(1_766_000_000);
  });

  it("rejects malformed ids", () => {
    expect(isFbc("fb.1.123.abc")).toBe(false);
    expect(isFbp("fb.1.1766000000123.12345")).toBe(false);
    expect(isFbp("someone@example.com")).toBe(false);
  });
});

describe("amounts", () => {
  it("turns Stripe cents into the major unit", () => {
    expect(toMajorUnits(2900)).toBe(29);
    expect(toMajorUnits(2500)).toBe(25);
    expect(toMajorUnits(2550)).toBe(25.5);
    expect(revenueAmount(2900)).toBe("29.00");
    expect(revenueAmount(2550)).toBe("25.50");
  });

  it("sends 0 for a 100% coupon and for anything that is not a whole number of cents", () => {
    expect(toMajorUnits(0)).toBe(0);
    expect(revenueAmount(0)).toBe("0.00");
    expect(toMajorUnits(null)).toBe(0);
    expect(toMajorUnits(-5)).toBe(0);
    expect(toMajorUnits(12.5)).toBe(0);
  });
});

describe("request facts", () => {
  it("takes the IP from CF-Connecting-IP first, then the first X-Forwarded-For hop", () => {
    expect(clientIp(new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "198.51.100.1" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "198.51.100.1, 10.0.0.1" }))).toBe("198.51.100.1");
    expect(clientIp(new Headers({ "x-forwarded-for": "not-an-ip" }))).toBeNull();
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.5:443, 10.0.0.1" }))).toBeNull();
    expect(clientIp(new Headers())).toBeNull();
  });

  it("masks the last IPv4 block and keeps 48 bits of an IPv6 address", () => {
    expect(maskIp("203.0.113.77")).toBe("203.0.113.0");
    expect(maskIp("2001:db8:85a3:8d3:1319:8a2e:370:7348")).toBe("2001:db8:85a3::");
    expect(maskIp("2001:db8::1")).toBe("2001:db8:0::");
    expect(maskIp("999.1.1.1")).toBeNull();
    // Never a full address through the IPv6 path: a port, a mapped IPv4, a zone, too many groups.
    expect(maskIp("203.0.113.5:443")).toBeNull();
    expect(maskIp("::ffff:203.0.113.5")).toBeNull();
    expect(maskIp("fe80::1%eth0")).toBeNull();
    expect(maskIp("1:2:3:4:5:6:7:8:9")).toBeNull();
    expect(maskIp("::1")).toBeNull();
    expect(maskIp("2002:cb00:7105::1")).toBeNull();
    expect(maskIp(undefined)).toBeNull();
  });
});

describe("attribution from the browser", () => {
  const sent = { ad_consent: true, fbc: FBC, fbp: FBP, utm_source: "facebook", utm_medium: "paid", utm_campaign: "nl-launch", utm_content: "fridge", utm_term: "x" };

  it("keeps fbc and fbp only with consent", () => {
    expect(cleanAttribution(sent)).toEqual({
      ad_consent: true,
      fbc: FBC,
      fbp: FBP,
      utm: { utm_source: "facebook", utm_medium: "paid", utm_campaign: "nl-launch", utm_content: "fridge" },
    });
    const refused = cleanAttribution({ ...sent, ad_consent: false });
    expect(refused).not.toHaveProperty("fbc");
    expect(refused).not.toHaveProperty("fbp");
    expect(cleanAttribution({ ...sent, ad_consent: "true" }).ad_consent).toBe(false);
  });

  it("drops an email in a UTM value and malformed ids", () => {
    const a = cleanAttribution({ ad_consent: true, fbc: "fb.1.x", fbp: "1", utm_source: "me@mail.test" });
    expect(a).toEqual({ ad_consent: true, utm: {} });
    expect(cleanAttribution(null)).toEqual({ ad_consent: false, utm: {} });
  });

  it("never stores a full address, whatever the header held", () => {
    for (const ip of ["203.0.113.5:443", "::ffff:203.0.113.5", "garbage"]) {
      const meta = measurementMetadata(cleanAttribution({}), { ip, ua: null });
      expect(meta).not.toHaveProperty("pl_ip");
      expect(JSON.stringify(meta)).not.toContain("203.0.113.5");
    }
  });

  it("puts fbc, fbp and the user agent in the metadata only with consent; the masked IP for Plausible always", () => {
    const visitor = { ip: "203.0.113.77", ua: "Mozilla/5.0 Test" };
    expect(measurementMetadata(cleanAttribution(sent), visitor)).toEqual({
      ad_consent: "true",
      utm_source: "facebook",
      utm_medium: "paid",
      utm_campaign: "nl-launch",
      utm_content: "fridge",
      fbc: FBC,
      fbp: FBP,
      ua: "Mozilla/5.0 Test",
      pl_ip: "203.0.113.0",
      pl_ua: "Mozilla/5.0 Test",
    });
    expect(measurementMetadata(cleanAttribution({ utm_source: "google" }), visitor)).toEqual({
      ad_consent: "false",
      utm_source: "google",
      pl_ip: "203.0.113.0",
      pl_ua: "Mozilla/5.0 Test",
    });
  });
});

describe("Meta configuration", () => {
  it("is off without the pixel id or the token", () => {
    expect(metaConfig(env({}))).toBeNull();
    expect(metaConfig(env({ META_PIXEL_ID: "123456789012345" }))).toBeNull();
    expect(metaConfig(env({ META_CAPI_TOKEN: "t" }))).toBeNull();
  });

  it("defaults the Graph version to v22.0 and keeps the test code only when set", () => {
    expect(metaConfig(env({ META_PIXEL_ID: "123456789012345", META_CAPI_TOKEN: "t" }))).toEqual({
      pixelId: "123456789012345",
      token: "t",
      graphVersion: "v22.0",
    });
    expect(metaConfig(env({ META_PIXEL_ID: "123456789012345", META_CAPI_TOKEN: "t", META_GRAPH_VERSION: "v26.0", META_TEST_EVENT_CODE: "TEST123" }))).toEqual({
      pixelId: "123456789012345",
      token: "t",
      graphVersion: "v26.0",
      testEventCode: "TEST123",
    });
  });

  it("includes test_event_code only when it is configured, and keeps the token out of the URL", () => {
    const event = browserEvent({ name: "ViewContent", eventId: "e1", nowMs: NOW, fbp: FBP, ip: null, ua: null });
    const plain = capiRequest({ pixelId: "1234567", token: "secret", graphVersion: "v22.0" }, event);
    expect(plain.url).toBe("https://graph.facebook.com/v22.0/1234567/events");
    expect(plain.url).not.toContain("secret");
    expect(plain.body).not.toHaveProperty("test_event_code");
    const tested = capiRequest({ pixelId: "1234567", token: "secret", graphVersion: "v22.0", testEventCode: "TEST123" }, event);
    expect(tested.body.test_event_code).toBe("TEST123");
  });
});

describe("browser events (ad-event)", () => {
  it("builds ViewContent with our own page URL and seconds", () => {
    expect(browserEvent({ name: "ViewContent", eventId: "e1", nowMs: NOW, fbc: FBC, fbp: FBP, ip: "203.0.113.7", ua: "Mozilla/5.0 T", value: 29, currency: "eur" })).toEqual({
      event_name: "ViewContent",
      event_time: 1_766_000_000,
      event_id: "e1",
      action_source: "website",
      event_source_url: "https://am-i-ready.com/preview",
      user_data: { fbc: FBC, fbp: FBP, client_ip_address: "203.0.113.7", client_user_agent: "Mozilla/5.0 T" },
    });
  });

  it("adds value and currency to InitiateCheckout", () => {
    const e = browserEvent({ name: "InitiateCheckout", eventId: "e2", nowMs: NOW, fbp: FBP, ip: null, ua: null, value: 25, currency: "gbp" });
    expect(e.custom_data).toEqual({ value: 25, currency: "GBP" });
    expect(e.user_data).toEqual({ fbp: FBP });
  });
});

const paidSession = (over: Partial<PurchaseSession> = {}): PurchaseSession => ({
  id: "cs_test_a1B2c3D4e5F6g7",
  amount_total: 2900,
  currency: "eur",
  customer_details: { email: "  Ana@Example.COM ", address: { country: "NL" } },
  metadata: {
    funnel: "red_folder_v1_1",
    market: "nl",
    ad_consent: "true",
    fbc: FBC,
    fbp: FBP,
    ua: "Mozilla/5.0 Buyer",
    utm_source: "facebook",
    utm_campaign: "nl-launch",
    pl_ip: "203.0.113.0",
    pl_ua: "Mozilla/5.0 Buyer",
  },
  ...over,
});

describe("Purchase (red-folder-webhook)", () => {
  it("uses the session id as event_id, the real amount in euros, and hashed email and country", async () => {
    expect(await purchaseEvent(paidSession(), NOW)).toEqual({
      event_name: "Purchase",
      event_time: 1_766_000_000,
      event_id: "cs_test_a1B2c3D4e5F6g7",
      action_source: "website",
      event_source_url: "https://am-i-ready.com/success",
      user_data: { fbc: FBC, fbp: FBP, em: [SHA_ANA], country: [SHA_NL], client_user_agent: "Mozilla/5.0 Buyer" },
      custom_data: { value: 29, currency: "EUR" },
    });
  });

  it("omits the country when Stripe has none, and sends 0 for a 100% coupon", async () => {
    const e = await purchaseEvent(paidSession({ amount_total: 0, customer_details: { email: "ana@example.com" } }), NOW);
    expect(e.user_data).not.toHaveProperty("country");
    expect(e.custom_data).toEqual({ value: 0, currency: "EUR" });
  });

  it("never carries the IP or anything else from the metadata", async () => {
    const e = await purchaseEvent(paidSession(), NOW);
    expect(JSON.stringify(e)).not.toContain("203.0.113");
    expect(JSON.stringify(e)).not.toContain("utm");
  });
});

describe("Plausible purchase", () => {
  const cfg = plausibleConfig(env({ PLAUSIBLE_DOMAIN: "am-i-ready.com" }))!;

  it("is off without PLAUSIBLE_DOMAIN and defaults to plausible.io", () => {
    expect(plausibleConfig(env({}))).toBeNull();
    expect(cfg).toEqual({ domain: "am-i-ready.com", host: "https://plausible.io" });
  });

  it("sends /success with the UTM parameters, the market and the revenue in major units", () => {
    const r = plausiblePurchase(cfg, paidSession(), "nl");
    expect(r.url).toBe("https://plausible.io/api/event");
    expect(r.body).toEqual({
      name: "purchase",
      domain: "am-i-ready.com",
      url: "https://am-i-ready.com/success?utm_source=facebook&utm_campaign=nl-launch",
      props: { market: "nl" },
      revenue: { amount: "29.00", currency: "EUR" },
    });
    expect(r.headers["X-Forwarded-For"]).toBe("203.0.113.0");
    expect(r.headers["CF-Connecting-IP"]).toBe("203.0.113.0");
    expect(r.headers["User-Agent"]).toBe("Mozilla/5.0 Buyer");
  });

  it("is sent without consent too, with no Meta field in it", () => {
    const meta = { funnel: "red_folder_v1_1", market: "uk", ad_consent: "false", utm_source: "google" };
    const r = plausiblePurchase(cfg, paidSession({ currency: "gbp", amount_total: 2500, metadata: meta }), "uk");
    expect(r.body.revenue).toEqual({ amount: "25.00", currency: "GBP" });
    expect(JSON.stringify(r)).not.toMatch(/fb\.1\.|@/);
  });

  it("uses a plain browser User-Agent, never a server library's, when the checkout kept none", () => {
    const r = plausiblePurchase(cfg, paidSession({ metadata: { market: "nl" } }), "nl");
    expect(r.headers["User-Agent"]).toBe(PLAUSIBLE_FALLBACK_UA);
    expect(r.headers["User-Agent"]).toMatch(/^Mozilla\/5\.0 .*Chrome\/\d+/);
    expect(r.headers["User-Agent"]).not.toMatch(/deno|node|fetch|curl|bot|webhook/i);
    expect(r.headers).not.toHaveProperty("X-Forwarded-For");
  });
});

describe("sending", () => {
  const event = browserEvent({ name: "ViewContent", eventId: "e1", nowMs: NOW, fbp: FBP, ip: null, ua: null });
  const cfg = { pixelId: "1234567", token: "t", graphVersion: "v22.0" };

  it("never throws when Meta fails or times out", async () => {
    expect(await sendCapi(vi.fn().mockRejectedValue(new Error("down")), cfg, event)).toBe(false);
    expect(await sendCapi(vi.fn().mockResolvedValue(new Response("{}", { status: 500 })), cfg, event)).toBe(false);
    expect(await sendCapi(vi.fn().mockResolvedValue(new Response("{}", { status: 200 })), cfg, event)).toBe(true);
  });

  it("reads Plausible's x-plausible-dropped header as a failure", async () => {
    const req = plausiblePurchase(plausibleConfig(env({ PLAUSIBLE_DOMAIN: "am-i-ready.com" }))!, paidSession(), "nl");
    const dropped = new Response("{}", { status: 202, headers: { "x-plausible-dropped": "1" } });
    expect(await sendPlausible(vi.fn().mockResolvedValue(dropped), req)).toBe(false);
    expect(await sendPlausible(vi.fn().mockResolvedValue(new Response("{}", { status: 202 })), req)).toBe(true);
    expect(await sendPlausible(vi.fn().mockRejectedValue(new Error("x")), req)).toBe(false);
  });
});
