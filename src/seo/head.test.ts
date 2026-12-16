import { describe, it, expect } from "vitest";
import { applyHead, headFor, renderHeadHtml } from "./head";
import { SEO_ROUTES, normalisePath, prerenderFileFor } from "./routes";

const attrs = (path: string, key: string, value: string) =>
  headFor(path).tags.filter((t) => t.attrs[key] === value);

describe("SEO head (SEO_MASTERPLAN S1.1, S1.5)", () => {
  it("each public page has its own title, description and self-referencing canonical", () => {
    const titles = new Set(SEO_ROUTES.map((r) => headFor(r.path).title));
    expect(titles.size).toBe(SEO_ROUTES.length);
    for (const r of SEO_ROUTES) {
      const canonical = attrs(r.path, "rel", "canonical").map((t) => t.attrs.href);
      expect(canonical).toEqual([r.path === "/" ? "https://am-i-ready.com/" : `https://am-i-ready.com${r.path}`]);
      expect(r.title.length).toBeLessThanOrEqual(60);
      expect(r.description.length).toBeLessThanOrEqual(210);
    }
  });

  it("the landings are hreflang alternates of each other, / is x-default", () => {
    const alt = attrs("/uk", "rel", "alternate").map((t) => `${t.attrs.hreflang} ${t.attrs.href}`);
    expect(alt).toEqual([
      "en-NL https://am-i-ready.com/",
      "en-GB https://am-i-ready.com/uk",
      "en-US https://am-i-ready.com/us",
      "x-default https://am-i-ready.com/",
    ]);
  });

  it("puts no price, offer or return policy in structured data", () => {
    for (const r of SEO_ROUTES) {
      const ld = headFor(r.path).tags.find((t) => t.tag === "script")!.text!;
      // Check schema types and property names, not prose: FAQ answers may
      // legitimately say "previewing" or "pay once".
      const types = new Set<string>();
      const keys = new Set<string>();
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) return v.forEach(walk);
        if (v && typeof v === "object") {
          for (const [k, x] of Object.entries(v)) {
            keys.add(k);
            if (k === "@type") [x].flat().forEach((t) => types.add(String(t)));
            walk(x);
          }
        }
      };
      walk(JSON.parse(ld));
      for (const t of types) expect(t).not.toMatch(/Offer|Product|ReturnPolicy|Rating|Review/i);
      for (const k of keys) {
        expect(k).not.toMatch(/^(offers|price|priceCurrency|priceSpecification|hasMerchantReturnPolicy|aggregateRating|review|reviews)$/i);
      }
      // And no amount with a currency anywhere in the markup.
      expect(ld).not.toMatch(/[€£$]\s?\d|\d\s?(EUR|GBP|USD)\b/);
    }
  });

  it("any other path is noindex and has no canonical", () => {
    for (const p of ["/start", "/premium/plans", "/nope"]) {
      expect(attrs(p, "name", "robots").map((t) => t.attrs.content)).toEqual(["noindex, follow"]);
      expect(attrs(p, "rel", "canonical")).toEqual([]);
    }
  });

  it("/UK/ is the same page as /uk", () => {
    expect(normalisePath("/UK/")).toBe("/uk");
    expect(headFor("/uk/").title).toBe(headFor("/uk").title);
    expect(prerenderFileFor("/uk")).toBe("uk.html");
    expect(prerenderFileFor("/")).toBe("index.html");
  });

  it("escapes the HTML it writes and replaces, not adds, tags in the browser", () => {
    expect(renderHeadHtml("/")).not.toMatch(/<\/script>[^\n]*<\/script>/);
    applyHead("/");
    applyHead("/uk");
    expect(document.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(document.querySelector('link[rel="canonical"]')!.getAttribute("href")).toBe("https://am-i-ready.com/uk");
    expect(document.title).toBe(headFor("/uk").title);
  });
});
