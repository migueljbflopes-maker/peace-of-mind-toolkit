import { describe, expect, it } from "vitest";
import { SEO_ROUTES, APP_ROUTES } from "@/seo/routes";
import { MARKETS } from "@/funnel/markets/registry";
import { GUIDES, GUIDE_PATHS, guideText, guidesForMarket, wordCount } from ".";
import { bannedIn } from "./banned";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

function links(text: string): string[] {
  return [...text.matchAll(LINK)].map((m) => m[2]);
}

function allInline(g: (typeof GUIDES)[number]): string[] {
  const out = [...g.intro];
  for (const s of g.sections)
    for (const b of s.blocks) {
      if (b.kind === "p" || b.kind === "note" || b.kind === "printable") out.push(b.text);
      if (b.kind === "ul" || b.kind === "ol" || b.kind === "checklist") out.push(...b.items);
      if (b.kind === "table") out.push(...b.rows.flat());
    }
  return out;
}

const KNOWN = new Set([...SEO_ROUTES.map((r) => r.path), "/start"]);

describe("pillar guides (SEO_MASTERPLAN S2.2 to S2.8)", () => {
  it("are the 7 planned guides, one per path", () => {
    expect(GUIDES.map((g) => g.path).sort()).toEqual(Object.values(GUIDE_PATHS).sort());
    expect(new Set(GUIDES.map((g) => g.slug)).size).toBe(7);
  });

  it.each(GUIDES.map((g) => [g.path, g] as const))("%s has at least 900 words a reader reads", (_, g) => {
    expect(wordCount(g)).toBeGreaterThanOrEqual(900);
  });

  it.each(GUIDES.map((g) => [g.path, g] as const))("%s fits the search result: title ≤ 60, description ≤ 155", (_, g) => {
    expect(g.title.length).toBeLessThanOrEqual(60);
    expect(g.description.length).toBeLessThanOrEqual(155);
    expect(g.description.length).toBeGreaterThanOrEqual(70);
  });

  it.each(GUIDES.map((g) => [g.path, g] as const))("%s uses no banned phrase", (_, g) => {
    expect(bannedIn([g.title, g.description, guideText(g)].join("\n"))).toEqual([]);
  });

  it.each(GUIDES.map((g) => [g.path, g] as const))("%s has a table or a list, an example page, FAQ and https sources", (_, g) => {
    const kinds = new Set(g.sections.flatMap((s) => s.blocks.map((b) => b.kind)));
    expect(["table", "ul", "ol", "checklist"].some((k) => kinds.has(k as never))).toBe(true);
    expect(kinds.has("example")).toBe(true);
    expect(g.faq.length).toBeGreaterThanOrEqual(3);
    expect(g.sources.length).toBeGreaterThan(0);
    for (const s of g.sources) expect(s.href).toMatch(/^https:\/\//);
  });

  it.each(GUIDES.map((g) => [g.path, g] as const))("%s links only to known pages and to https sites, never to /start in the text", (_, g) => {
    for (const href of allInline(g).flatMap(links)) {
      if (href.startsWith("/")) {
        const path = href.split("#")[0];
        expect(KNOWN.has(path), href).toBe(true);
        expect(path, "the one call to action is the guide's cta").not.toBe("/start");
      } else {
        expect(href).toMatch(/^https:\/\//);
      }
    }
  });

  it("never writes a price into a guide", () => {
    for (const g of GUIDES) expect(guideText(g)).not.toMatch(/[€£$]\s?\d/);
  });

  it("the Dutch kit guide cites exactly the NL market's sources", () => {
    expect(GUIDES.find((g) => g.path === GUIDE_PATHS.kitNl)!.sources).toEqual(MARKETS.nl.sources);
  });

  it("the UK guide follows beready.campaign.gov.uk", () => {
    const uk = GUIDES.find((g) => g.path === GUIDE_PATHS.planUk)!;
    expect(uk.sources.some((s) => s.href.startsWith("https://beready.campaign.gov.uk"))).toBe(true);
  });

  it("guides are public pages, not app routes", () => {
    for (const g of GUIDES) expect(APP_ROUTES).not.toContain(g.path);
  });

  it("each market's footer and landing link 4 guides, its own first", () => {
    for (const id of Object.keys(MARKETS) as (keyof typeof MARKETS)[]) {
      const list = guidesForMarket(id);
      expect(list).toHaveLength(4);
      expect(list[0].market).toBe(id);
      for (const g of list) expect(g.market === null || g.market === id).toBe(true);
    }
  });
});
