import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { cleanPayload, onTrack, track } from "./track";
import { adsConsent, adsConversionId, setAdsConsent, trackAdsConversion } from "./googleAds";
import { ConsentBanner } from "./ConsentBanner";
import { setAdConsent } from "./attribution";
import { MARKET_PRICES } from "@/config/pricing";

describe("track", () => {
  it("adds the market to every event", () => {
    const seen: unknown[] = [];
    const off = onTrack((event, props) => seen.push([event, props]));
    track("landing_view");
    track("builder_section_completed", { n: 2 });
    off();
    expect(seen).toEqual([
      ["landing_view", { market: "nl" }],
      ["builder_section_completed", { n: 2, market: "nl" }],
    ]);
  });
});

describe("what Plausible receives", () => {
  it("never the session id or unlock token, in the page URL or the referrer", () => {
    const out = cleanPayload(
      { n: "pageview", u: "https://am-i-ready.com/success?session_id=cs_live_x", r: "https://am-i-ready.com/unlock?token=" + "T".repeat(43), d: "am-i-ready.com" },
      "https://am-i-ready.com",
    );
    expect(out).toEqual({ n: "pageview", u: "https://am-i-ready.com/success", r: null, d: "am-i-ready.com" });
  });
});

describe("Google Ads", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.querySelectorAll("script[src*='googletagmanager']").forEach((s) => s.remove());
    delete window.gtag;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("accepts only an AW- conversion id", () => {
    expect(adsConversionId("AW-123/abc")).toEqual({ tagId: "AW-123", sendTo: "AW-123/abc" });
    expect(adsConversionId("")).toBeNull();
    expect(adsConversionId("https://evil.test")).toBeNull();
  });

  it("sends nothing and shows no banner without a conversion id", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION", "");
    vi.stubEnv("VITE_AD_MEASUREMENT", "");
    render(
      <MemoryRouter>
        <ConsentBanner />
      </MemoryRouter>,
    );
    expect(screen.queryByRole("region", { name: "Ad measurement" })).toBeNull();
    trackAdsConversion(29, "EUR");
    expect(document.querySelector("script[src*='googletagmanager']")).toBeNull();
  });

  it("loads gtag only after consent", async () => {
    vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION", "AW-123/abc");
    render(
      <MemoryRouter>
        <ConsentBanner />
      </MemoryRouter>,
    );
    trackAdsConversion(29, "EUR");
    expect(document.querySelector("script[src*='googletagmanager']")).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: "Essential only" }));
    expect(adsConsent()).toBe("denied");
    trackAdsConversion(29, "EUR");
    expect(document.querySelector("script[src*='googletagmanager']")).toBeNull();
  });

  it("on start after an earlier yes, gives Google the page without its query", async () => {
    vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION", "AW-123/abc");
    setAdConsent(true);
    window.history.replaceState(null, "", "/uk?utm_source=google&token=secret");
    vi.resetModules();
    const { startAnalytics } = await import("./track");
    startAnalytics("");
    window.history.replaceState(null, "", "/");
    const config = (window.dataLayer as IArguments[]).map((a) => Array.from(a)).filter((a) => a[0] === "config").pop();
    expect((config?.[2] as { page_location: string }).page_location).toBe(`${window.location.origin}/uk`);
  });

  it("reports the purchase value and currency once accepted", () => {
    vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION", "AW-123/abc");
    setAdsConsent("granted");
    expect(document.querySelector("script[src*='googletagmanager']")).not.toBeNull();
    const config = (window.dataLayer as IArguments[]).map((a) => Array.from(a)).find((a) => a[0] === "config");
    expect(config?.[2]).toMatchObject({ send_page_view: false, page_referrer: "" });
    expect(String((config?.[2] as { page_location: string }).page_location)).not.toContain("?");
    const calls: unknown[][] = [];
    window.gtag = (...args: unknown[]) => calls.push(args);
    window.history.replaceState(null, "", "/success?session_id=cs_test_secret");
    track("purchase", { value: MARKET_PRICES.nl.amount });
    window.history.replaceState(null, "", "/");
    expect(calls).toContainEqual([
      "event",
      "conversion",
      { send_to: "AW-123/abc", value: MARKET_PRICES.nl.amount, currency: MARKET_PRICES.nl.currency, page_location: `${window.location.origin}/success`, page_referrer: "" },
    ]);
    expect(JSON.stringify(calls)).not.toContain("cs_test_secret");
  });
});
