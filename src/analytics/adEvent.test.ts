import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendAdEvent, sendViewContentOnce, viewContentOnPreview } from "./adEvent";
import { captureVisit, resetMemoryForTests, setAdConsent } from "./attribution";
import { MARKET_PRICES } from "@/config/pricing";

const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetMemoryForTests();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("VITE_SUPABASE_URL", "https://project.supabase.co");
  window.history.replaceState(null, "", "/preview");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const bodies = () => fetchMock.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));

describe("ad-event from the browser", () => {
  it("sends nothing without consent, or after Essential only", () => {
    expect(sendAdEvent("ViewContent")).toBe(false);
    setAdConsent(false);
    expect(sendAdEvent("InitiateCheckout", "nl")).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing from /start or /folder, even with consent", () => {
    setAdConsent(true);
    for (const path of ["/start", "/folder", "/result"]) {
      window.history.replaceState(null, "", path);
      expect(sendAdEvent("ViewContent")).toBe(false);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("with consent, posts only the event, a random id, fbp, fbc and the price to our own function", () => {
    captureVisit("https://am-i-ready.com/?fbclid=IwAR0abc", 1_766_000_000_123);
    setAdConsent(true);
    sendAdEvent("InitiateCheckout", "uk");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://project.supabase.co/functions/v1/ad-event");
    expect(init).toMatchObject({ method: "POST", keepalive: true, mode: "no-cors" });
    const body = bodies()[0];
    expect(Object.keys(body).sort()).toEqual(["currency", "event_id", "event_name", "fbc", "fbp", "value"]);
    expect(body).toMatchObject({
      event_name: "InitiateCheckout",
      fbc: "fb.1.1766000000123.IwAR0abc",
      value: MARKET_PRICES.uk.amount,
      currency: MARKET_PRICES.uk.currency,
    });
    expect(body.fbp).toMatch(/^fb\.1\.\d{13}\.\d{10}$/);
  });

  it("sends ViewContent once per visit", () => {
    setAdConsent(true);
    expect(sendViewContentOnce()).toBe(true);
    expect(sendViewContentOnce()).toBe(false);
    expect(bodies().map((b) => b.event_name)).toEqual(["ViewContent"]);
  });

  it("on /preview, a late 'Allow ad measurement' sends ViewContent at once, with the fbclid held in memory as fbc", () => {
    captureVisit("https://am-i-ready.com/?fbclid=IwAR0late", 1_766_000_000_123);
    const stop = viewContentOnPreview();
    expect(fetchMock).not.toHaveBeenCalled();
    setAdConsent(true);
    setAdConsent(true);
    stop();
    expect(bodies()).toHaveLength(1);
    expect(bodies()[0]).toMatchObject({ event_name: "ViewContent", fbc: "fb.1.1766000000123.IwAR0late" });
  });

  it("never throws when the network fails", () => {
    setAdConsent(true);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    expect(() => sendAdEvent("ViewContent")).not.toThrow();
  });
});
