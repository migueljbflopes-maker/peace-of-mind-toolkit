import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  AD_CONSENT_EVENT,
  AD_CONSENT_KEY,
  LEGACY_CONSENT_KEY,
  TTL_MS,
  UTM_STORAGE_KEY,
  adConsent,
  adIds,
  attributionForCheckout,
  captureVisit,
  formatFbc,
  formatFbp,
  resetMemoryForTests,
  setAdConsent,
  storedUtm,
} from "./attribution";
import { BANNER_PATHS, ConsentBanner, adMeasurementConfigured } from "./ConsentBanner";

const NOW = 1_766_000_000_123;
const AD_URL = "https://am-i-ready.com/?utm_source=facebook&utm_medium=paid&utm_campaign=nl-launch&utm_content=fridge&fbclid=IwAR0abc-DEF_123&angle=fridge";

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  resetMemoryForTests();
  window.history.replaceState(null, "", "/");
});
afterEach(() => vi.unstubAllEnvs());

describe("fbc and fbp in the browser", () => {
  it("use Meta's formats with milliseconds", () => {
    expect(formatFbc("IwAR0abc-DEF_123", NOW)).toBe("fb.1.1766000000123.IwAR0abc-DEF_123");
    expect(formatFbc("bad id!", NOW)).toBeNull();
    expect(formatFbp(NOW, "1234567890")).toBe("fb.1.1766000000123.1234567890");
    expect(formatFbp(NOW)).toMatch(/^fb\.1\.1766000000123\.[1-9]\d{9}$/);
  });
});

describe("without an answer (the default)", () => {
  it("keeps the UTM parameters for 30 days and not one byte of the fbclid", () => {
    captureVisit(AD_URL, NOW);
    expect(storedUtm(NOW)).toEqual({ utm_source: "facebook", utm_medium: "paid", utm_campaign: "nl-launch", utm_content: "fridge" });
    expect(storedUtm(NOW + TTL_MS + 1)).toEqual({});
    const everything = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage });
    expect(everything).not.toContain("IwAR0abc");
    expect(localStorage.getItem(AD_CONSENT_KEY)).toBeNull();
    expect(adConsent(NOW)).toBeNull();
    expect(adIds(NOW)).toBeNull();
  });

  it("takes the fbclid out of the address bar and keeps the rest", () => {
    window.history.replaceState(null, "", "/?utm_source=facebook&fbclid=IwAR0abc&angle=fridge");
    captureVisit(window.location.href, NOW);
    expect(window.location.search).toBe("?utm_source=facebook&angle=fridge");
  });

  it("sends the checkout the UTM parameters and ad_consent false, nothing else", () => {
    captureVisit(AD_URL, NOW);
    expect(attributionForCheckout(NOW)).toEqual({
      ad_consent: false,
      utm_source: "facebook",
      utm_medium: "paid",
      utm_campaign: "nl-launch",
      utm_content: "fridge",
    });
  });

  it("last touch wins", () => {
    captureVisit(AD_URL, NOW);
    captureVisit("https://am-i-ready.com/uk?utm_source=google&utm_campaign=uk", NOW + 1000);
    expect(storedUtm(NOW + 1000)).toEqual({ utm_source: "google", utm_campaign: "uk" });
    captureVisit("https://am-i-ready.com/uk", NOW + 2000);
    expect(storedUtm(NOW + 2000)).toEqual({ utm_source: "google", utm_campaign: "uk" });
  });

  it("never keeps an email put in a campaign link", () => {
    captureVisit("https://am-i-ready.com/?utm_source=me@mail.test&utm_campaign=x", NOW);
    expect(JSON.stringify({ ...localStorage })).not.toContain("mail.test");
  });
});

describe("Essential only", () => {
  it("stores the refusal and drops the click held in memory", () => {
    captureVisit(AD_URL, NOW);
    setAdConsent(false, NOW);
    expect(adConsent(NOW)).toBe(false);
    expect(adIds(NOW)).toBeNull();
    setAdConsent(true, NOW + 1);
    expect(adIds(NOW + 1)).not.toHaveProperty("fbc");
    expect(JSON.stringify({ ...localStorage })).not.toContain("IwAR0abc");
  });
});

describe("Allow ad measurement", () => {
  it("stores ad_consent, a first-party fbp and the fbc of the click, for 30 days", () => {
    captureVisit(AD_URL, NOW);
    setAdConsent(true, NOW + 5000);
    const ids = adIds(NOW + 5000)!;
    expect(ids.fbc).toBe("fb.1.1766000000123.IwAR0abc-DEF_123");
    expect(ids.fbp).toMatch(/^fb\.1\.1766000005123\.\d{10}$/);
    expect(adConsent(NOW + TTL_MS + 5001)).toBeNull();
    expect(adIds(NOW + TTL_MS + 5001)).toBeNull();
  });

  it("turns a click held in memory into fbc when consent comes later, on /preview", () => {
    captureVisit(AD_URL, NOW);
    // landing -> /start -> /folder -> /preview in the same tab: still in memory
    setAdConsent(true, NOW + 600_000);
    expect(adIds(NOW + 600_000)?.fbc).toBe("fb.1.1766000000123.IwAR0abc-DEF_123");
  });

  it("keeps the fbp across visits and turns a new click into a new fbc", () => {
    captureVisit(AD_URL, NOW);
    setAdConsent(true, NOW);
    const first = adIds(NOW)!;
    resetMemoryForTests();
    captureVisit("https://am-i-ready.com/?fbclid=NEWCLICK", NOW + 1000);
    const second = adIds(NOW + 1000)!;
    expect(second.fbp).toBe(first.fbp);
    expect(second.fbc).toBe("fb.1.1766000001123.NEWCLICK");
  });

  it("sends the checkout fbc and fbp with the UTM parameters", () => {
    captureVisit(AD_URL, NOW);
    setAdConsent(true, NOW);
    expect(attributionForCheckout(NOW)).toMatchObject({
      ad_consent: true,
      fbc: "fb.1.1766000000123.IwAR0abc-DEF_123",
      fbp: expect.stringMatching(/^fb\.1\.\d{13}\.\d{10}$/),
      utm_source: "facebook",
    });
  });

  it("tells the page, so /preview can send ViewContent at once", () => {
    const heard = vi.fn();
    window.addEventListener(AD_CONSENT_EVENT, heard);
    setAdConsent(true, NOW);
    window.removeEventListener(AD_CONSENT_EVENT, heard);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it("does not count the Google-only answer of C12 as consent for Meta", () => {
    localStorage.setItem(LEGACY_CONSENT_KEY, "granted");
    expect(adConsent(NOW)).toBeNull();
    setAdConsent(false, NOW);
    expect(localStorage.getItem(LEGACY_CONSENT_KEY)).toBeNull();
  });
});

describe("the banner", () => {
  const at = (path: string) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <ConsentBanner />
      </MemoryRouter>,
    );

  it("is off unless the build measures ads", () => {
    vi.stubEnv("VITE_AD_MEASUREMENT", "");
    vi.stubEnv("VITE_GOOGLE_ADS_CONVERSION", "");
    expect(adMeasurementConfigured()).toBe(false);
    at("/");
    expect(screen.queryByTestId("consent-banner")).toBeNull();
  });

  it("shows only on the landings and /preview", async () => {
    vi.stubEnv("VITE_AD_MEASUREMENT", "on");
    expect(BANNER_PATHS).toEqual(["/", "/uk", "/us", "/build", "/preview"]);
    for (const path of ["/", "/uk", "/us", "/build", "/preview"]) {
      const { unmount } = at(path);
      expect(await screen.findByTestId("consent-banner")).toBeTruthy();
      unmount();
    }
    for (const path of ["/start", "/folder", "/result", "/success", "/privacy"]) {
      const { unmount } = at(path);
      expect(screen.queryByTestId("consent-banner")).toBeNull();
      unmount();
    }
  });

  it("offers two answers with the same weight and no preselection", async () => {
    vi.stubEnv("VITE_AD_MEASUREMENT", "on");
    at("/");
    const essential = await screen.findByRole("button", { name: "Essential only" });
    const allow = screen.getByRole("button", { name: "Allow ad measurement" });
    expect(essential.className).toBe(allow.className);
    expect(document.activeElement).not.toBe(allow);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("goes away after an answer and stays away", async () => {
    vi.stubEnv("VITE_AD_MEASUREMENT", "on");
    const { unmount } = at("/");
    fireEvent.click(await screen.findByRole("button", { name: "Allow ad measurement" }));
    expect(screen.queryByTestId("consent-banner")).toBeNull();
    expect(adConsent()).toBe(true);
    unmount();
    at("/preview");
    expect(screen.queryByTestId("consent-banner")).toBeNull();
  });
});

describe("UTM storage format", () => {
  it("ignores a stored value without an expiry", () => {
    localStorage.setItem(UTM_STORAGE_KEY, JSON.stringify({ utm: { utm_source: "x" } }));
    expect(storedUtm(NOW)).toEqual({});
  });
});
