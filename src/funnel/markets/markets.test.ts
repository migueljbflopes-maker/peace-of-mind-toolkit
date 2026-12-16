import { describe, it, expect } from "vitest";
import { MARKETS, resolveMarket } from "./index";

describe("market from the URL (C9b)", () => {
  it("the landing path decides first: /uk and /us, / is the Netherlands", () => {
    expect(resolveMarket("/uk", "", null)).toBe("uk");
    expect(resolveMarket("/US", "", "nl")).toBe("us");
    expect(resolveMarket("/", "", null)).toBe("nl");
  });

  it("?m= works on any page, so an ad can link straight to /start", () => {
    expect(resolveMarket("/start", "?m=uk", null)).toBe("uk");
    expect(resolveMarket("/start", "?utm_source=x&m=US", null)).toBe("us");
    expect(resolveMarket("/start", "?m=nl", "us")).toBe("nl");
  });

  it("otherwise the market remembered in this tab, then the Netherlands", () => {
    expect(resolveMarket("/result", "", "us")).toBe("us");
    expect(resolveMarket("/result", "?m=fr", "bogus")).toBe("nl");
  });
});

describe("/ is always the Netherlands (SEO_MASTERPLAN S1.2)", () => {
  it("ignores the market remembered in the tab and ?m=", () => {
    expect(resolveMarket("/", "", "uk")).toBe("nl");
    expect(resolveMarket("/", "", "us")).toBe("nl");
    expect(resolveMarket("/", "?m=us", "us")).toBe("nl");
  });

  it("the funnel still keeps the market the visitor arrived with", () => {
    expect(resolveMarket("/start", "", "us")).toBe("us");
  });
});

describe("market settings", () => {
  it("match the Board's table", () => {
    const row = (id: keyof typeof MARKETS) => {
      const m = MARKETS[id];
      return [m.price.currency, m.emergencyNumber, m.pdfFormat, m.water.perPersonPerDay, m.water.unit, m.defaultCountry];
    };
    expect(row("nl")).toEqual(["EUR", "112", "a4", 3, "L", "NL"]);
    expect(row("uk")).toEqual(["GBP", "999", "a4", 3, "L", "GB"]);
    expect(row("us")).toEqual(["USD", "911", "letter", 1, "gal", "US"]);
  });

  it("cite official sources only", () => {
    const hosts = Object.values(MARKETS).flatMap((m) => m.sources.map((s) => new URL(s.href).hostname));
    expect(hosts).toEqual(["www.government.nl", "english.denkvooruit.nl", "beready.campaign.gov.uk", "www.ready.gov"]);
  });
});
