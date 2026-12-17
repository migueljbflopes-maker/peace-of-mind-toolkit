import { describe, expect, it, vi } from "vitest";
import { claimConversion, reportConversion, type ConversionDeps } from "./conversion";
import { webhookAction } from "./event";
import type { PurchaseSession } from "../_shared/adMeasurement";

const NOW = 1_766_000_000_456;
const FBP = "fb.1.1766000000123.1234567890";
const FBC = "fb.1.1766000000123.IwAR0abc";
const ALL = { PLAUSIBLE_DOMAIN: "am-i-ready.com", META_PIXEL_ID: "123456789012345", META_CAPI_TOKEN: "tok" };

const stripeSession = (metadata: Record<string, string>, over: Record<string, unknown> = {}) => ({
  id: "cs_live_abcdefghij123",
  object: "checkout.session",
  payment_status: "paid",
  status: "complete",
  amount_total: 2900,
  currency: "eur",
  created: 1_766_000_000,
  customer_details: { email: "  Buyer@Example.com ", address: { country: "NL" } },
  metadata: { funnel: "red_folder_v1_1", market: "nl", ...metadata },
  ...over,
});

function setup(env: Record<string, string> = ALL, claim = vi.fn().mockResolvedValue(true)) {
  const fetch = vi.fn().mockImplementation(async () => new Response("{}", { status: 202 }));
  const log = vi.fn();
  const deps: ConversionDeps = { claim, env: (n) => env[n], fetch, now: () => NOW, log };
  const call = (host: string) => fetch.mock.calls.find(([url]) => String(url).includes(host));
  return { deps, fetch, log, claim, call };
}

const delivered = (s: ReturnType<typeof stripeSession>) => {
  const action = webhookAction({ type: "checkout.session.completed", data: { object: s } });
  if (action.kind !== "deliver") throw new Error("not delivered");
  return action;
};

describe("purchase measurement in red-folder-webhook", () => {
  it("always sends the Plausible purchase, even without ad consent, with UTM, amount and currency", async () => {
    const { deps, fetch, call } = setup();
    const action = delivered(stripeSession({ ad_consent: "false", utm_source: "facebook", utm_campaign: "nl-launch", pl_ip: "203.0.113.0", pl_ua: "Mozilla/5.0 Buyer" }));
    const report = await reportConversion(action.session, action.paid.market, deps);
    expect(report).toEqual({ claimed: true, plausible: true, meta: null });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = call("plausible.io")!;
    expect(url).toBe("https://plausible.io/api/event");
    expect(JSON.parse(init.body)).toEqual({
      name: "purchase",
      domain: "am-i-ready.com",
      url: "https://am-i-ready.com/success?utm_source=facebook&utm_campaign=nl-launch",
      props: { market: "nl" },
      revenue: { amount: "29.00", currency: "EUR" },
    });
    expect(init.headers["X-Forwarded-For"]).toBe("203.0.113.0");
    expect(init.headers["User-Agent"]).toBe("Mozilla/5.0 Buyer");
  });

  it("with consent, also sends Purchase to Meta: session id as event_id, real value, hashed email and country, seconds", async () => {
    const { deps, call } = setup();
    const action = delivered(stripeSession({ ad_consent: "true", fbc: FBC, fbp: FBP, ua: "Mozilla/5.0 Buyer" }, { amount_total: 2500, currency: "gbp" }));
    const report = await reportConversion(action.session, "uk", deps);
    expect(report).toEqual({ claimed: true, plausible: true, meta: true });
    const [url, init] = call("graph.facebook.com")!;
    expect(url).toBe("https://graph.facebook.com/v22.0/123456789012345/events");
    const body = JSON.parse(init.body);
    expect(body).not.toHaveProperty("test_event_code");
    expect(body.data[0]).toEqual({
      event_name: "Purchase",
      event_time: 1_766_000_000,
      event_id: "cs_live_abcdefghij123",
      action_source: "website",
      event_source_url: "https://am-i-ready.com/success",
      user_data: {
        fbc: FBC,
        fbp: FBP,
        // sha256("buyer@example.com"), sha256("nl")
        em: ["6a6c26195c3682faa816966af789717c3bfa834eee6c599d667d2b3429c27cfd"],
        country: ["1843653496800edfd0d30326c82f53b0338ed408468cca4a2f1b52f2f6395fc9"],
        client_user_agent: "Mozilla/5.0 Buyer",
      },
      custom_data: { value: 25, currency: "GBP" },
    });
    expect(String(body.data[0].event_time)).toHaveLength(10);
  });

  it("adds test_event_code only when META_TEST_EVENT_CODE is set", async () => {
    const { deps, call } = setup({ ...ALL, META_TEST_EVENT_CODE: "TEST777" });
    const action = delivered(stripeSession({ ad_consent: "true", fbp: FBP }));
    await reportConversion(action.session, "nl", deps);
    expect(JSON.parse(call("graph.facebook.com")![1].body).test_event_code).toBe("TEST777");
  });

  it("sends nothing to Meta without consent or without both secrets", async () => {
    for (const [meta, env] of [
      [{ ad_consent: "false", fbp: FBP }, ALL],
      [{ fbp: FBP }, ALL],
      [{ ad_consent: "true", fbp: FBP }, { PLAUSIBLE_DOMAIN: "am-i-ready.com", META_PIXEL_ID: "123456789012345" }],
    ] as const) {
      const { deps, call } = setup(env as Record<string, string>);
      const action = delivered(stripeSession(meta as Record<string, string>));
      await reportConversion(action.session, "nl", deps);
      expect(call("graph.facebook.com")).toBeUndefined();
      expect(call("plausible.io")).toBeDefined();
    }
  });

  it("handles a 100% coupon (amount 0) without failing", async () => {
    const { deps, call } = setup();
    const action = delivered(stripeSession({ ad_consent: "true", fbp: FBP }, { amount_total: 0 }));
    expect(await reportConversion(action.session, "nl", deps)).toEqual({ claimed: true, plausible: true, meta: true });
    expect(JSON.parse(call("plausible.io")![1].body).revenue).toEqual({ amount: "0.00", currency: "EUR" });
    expect(JSON.parse(call("graph.facebook.com")![1].body).data[0].custom_data).toEqual({ value: 0, currency: "EUR" });
  });

  it("sends nothing when another delivery already reported this session (Stripe retry, async success)", async () => {
    const { deps, fetch } = setup(ALL, vi.fn().mockResolvedValue(false));
    const action = delivered(stripeSession({ ad_consent: "true", fbp: FBP }));
    expect(await reportConversion(action.session, "nl", deps)).toEqual({ claimed: false, plausible: null, meta: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("never throws: a failed claim (column missing) or failed sends are logged without buyer data", async () => {
    const failing = setup(ALL, vi.fn().mockRejectedValue(new Error('column "conversion_reported_at" does not exist')));
    const action = delivered(stripeSession({ ad_consent: "true", fbp: FBP }));
    expect(await reportConversion(action.session, "nl", failing.deps)).toEqual({ claimed: false, plausible: null, meta: null });

    const down = setup();
    down.fetch.mockRejectedValue(new Error("down"));
    expect(await reportConversion(action.session, "nl", down.deps)).toEqual({ claimed: true, plausible: false, meta: false });
    const logged = JSON.stringify([...failing.log.mock.calls, ...down.log.mock.calls]);
    expect(logged).not.toMatch(/example\.com|buyer|fb\.1\./i);
  });

  it("is off for Plausible without PLAUSIBLE_DOMAIN", async () => {
    const { deps, fetch } = setup({});
    const action = delivered(stripeSession({ ad_consent: "false" }));
    expect(await reportConversion(action.session, "nl", deps)).toEqual({ claimed: true, plausible: null, meta: null });
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("claimConversion", () => {
  it("sets conversion_reported_at only where it is empty, for this session", async () => {
    const calls: unknown[][] = [];
    const chain = {
      update: (...a: unknown[]) => (calls.push(["update", ...a]), chain),
      eq: (...a: unknown[]) => (calls.push(["eq", ...a]), chain),
      is: (...a: unknown[]) => (calls.push(["is", ...a]), chain),
      select: async () => ({ data: [{ id: "p1" }], error: null }),
    };
    const db = { from: (t: string) => (calls.push(["from", t]), chain) };
    expect(await claimConversion(db, "cs_live_abcdefghij123")()).toBe(true);
    expect(calls).toContainEqual(["from", "purchases"]);
    expect(calls).toContainEqual(["eq", "stripe_session_id", "cs_live_abcdefghij123"]);
    expect(calls).toContainEqual(["is", "conversion_reported_at", null]);
  });

  it("is false when the row was already claimed", async () => {
    const chain = { update: () => chain, eq: () => chain, is: () => chain, select: async () => ({ data: [], error: null }) };
    expect(await claimConversion({ from: () => chain }, "cs_live_abcdefghij123")()).toBe(false);
  });
});

it("the delivered session type carries what measurement reads", () => {
  const s: PurchaseSession = stripeSession({});
  expect(s.id).toMatch(/^cs_/);
});
