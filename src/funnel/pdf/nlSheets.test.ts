import { describe, expect, it } from "vitest";
import { ALERT_PHRASES, ALERT_WORDS, CALL_ADDRESS, CALL_ASKED, CALL_FIRST, CALL_PHRASES, NEIGHBOUR_PHRASES, SHOPS, SHOP_PHRASES } from "./i18n/nlSheets";
import { FIXTURE_CASES, fixtureInput, renderFixture } from "./fixtures/render";

/** The two Dutch sheets (2026-12-25): Netherlands only, and sized to the household. */
const cases = (market: string) => FIXTURE_CASES.filter((c) => c.market === market);

describe("the Dutch sheets", () => {
  it("wait for a native speaker's review, every string of them", () => {
    const all = [...ALERT_PHRASES, ...ALERT_WORDS, CALL_ADDRESS, CALL_ASKED, CALL_FIRST, ...CALL_PHRASES, ...NEIGHBOUR_PHRASES, ...SHOP_PHRASES, ...SHOPS.flatMap((s) => [s.shop, ...s.items])];
    for (const s of all) {
      expect(s.nl.trim() && s.en.trim(), s.nl).toBeTruthy();
      expect(s.needsNativeReview, s.nl).toBe(true);
    }
  });

  it.each(cases("nl"))("$name: every phrase with its English, one page each, nothing past the footer", ({ fixture, market }) => {
    const input = fixtureInput(fixture, market);
    const r = renderFixture(input);
    const pages = Array.from({ length: r.pages }, (_, i) => i + 1);
    const dutch = pages.filter((p) => r.page(p).includes("B3 ALERTS & 112 IN DUTCH"));
    const shopping = pages.filter((p) => r.page(p).includes("B4 72-HOUR SHOPPING LIST IN DUTCH"));
    expect([dutch.length, shopping.length]).toEqual([1, 1]);
    for (const s of [...ALERT_PHRASES, ...ALERT_WORDS, ...CALL_PHRASES, ...NEIGHBOUR_PHRASES]) {
      expect(r.page(dutch[0])).toContain(s.nl);
      expect(r.page(dutch[0])).toContain(s.en);
    }
    if (input.folder.homeAddress) expect(r.page(dutch[0])).toContain(input.folder.homeAddress);
    const people = (input.check.adults ?? 0) + (input.check.children ?? 0);
    expect(r.page(shopping[0])).toContain(`${people * 9} L`);
    expect(r.page(shopping[0])).toContain(`${people * 9} meals`);
    expect(r.page(shopping[0])).toContain(`€${(input.check.adults ?? 0) * 70 + (input.check.children ?? 0) * 30}`);
    expect(r.page(shopping[0]).includes("Dierenvoer")).toBe(input.check.pets.some((p) => p !== "none"));
    // Only the footer's own two lines sit below 280 mm on A4.
    for (const p of [...dutch, ...shopping]) expect(r.log.filter((l) => l.page === p && l.y > 280)).toHaveLength(2);
  });

  it.each([...cases("uk"), ...cases("us")])("$name: not printed", ({ fixture, market }) => {
    expect(renderFixture(fixtureInput(fixture, market)).all).not.toMatch(/Supermarkt|Blijf binnen/);
  });
});
