import { describe, expect, it } from "vitest";
import { NATIVE_REVIEW_DATE, NL, NL_STRINGS } from "./i18n/nl";
import { FIXTURE_CASES, fixtureInput, renderFixture } from "./fixtures/render";

/**
 * V2-2: what someone else reads (door notice, fridge responder table, ICE
 * cards) is Dutch first and larger in the Netherlands, and stays English in
 * the UK and the US. The Dutch comes only from src/funnel/pdf/i18n/nl.ts.
 */
const nlCases = FIXTURE_CASES.filter((c) => c.market === "nl");
const otherCases = FIXTURE_CASES.filter((c) => c.market !== "nl");

/** Dutch words that only the bilingual pieces print. */
const DUTCH = /GEËVACUEERD|Iedereen|huisdieren|vertrokken|HULPVERLENERS|Naam|Geboortedatum|Allergieën|Medicatie|Contactpersoon|NOODCONTACT|BEREIKBAAR/;

describe("V2-2 bilingual NL/EN pieces", () => {
  it("every Dutch string is in the translations file; the ten reviewed ones keep their review, the two added later wait for one", () => {
    expect(NL_STRINGS.length).toBe(12);
    // Added from user feedback on 2026-12-16 (owner's wording), after the native review.
    const awaiting: string[] = [NL.doorEmergencyContact.nl, NL.doorReachUs.nl];
    for (const entry of NL_STRINGS) {
      expect(entry.nl.trim()).not.toBe("");
      expect(entry.en.trim()).not.toBe("");
      if (awaiting.includes(entry.nl)) {
        expect(entry.needsNativeReview).toBe(true);
        expect(entry.nativeReviewedOn).toBeUndefined();
      } else {
        // Reviewed by a native speaker and approved by the owner on 2026-12-16.
        expect(entry.needsNativeReview).toBe(false);
        expect(entry.nativeReviewedOn).toBe(NATIVE_REVIEW_DATE);
      }
    }
    expect(NL_STRINGS.filter((e) => !e.needsNativeReview)).toHaveLength(10);
  });

  it.each(otherCases)("$name: no Dutch at all, the pieces stay English", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    expect(r.all).not.toMatch(DUTCH);
    expect(r.all).toContain("EVACUATED");
    expect(r.all).toContain("CALL FIRST (OUT OF AREA)");
  });

  it.each(nlCases)("$name: door notice, fridge table and ICE cards in Dutch first, then English", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const sizeOf = (text: string) => r.log.find((l) => l.text === text)?.size ?? 0;
    // Door notice: the Dutch title is the big one, English under it.
    expect(sizeOf(NL.doorTitle.nl)).toBeGreaterThan(sizeOf(NL.doorTitle.en));
    expect(r.all).toContain(NL.doorPeopleOut.nl);
    expect(r.all).toContain(NL.doorPeopleOut.en);
    if (fixture.check.pets.some((p) => p !== "none")) expect(r.all).toContain(NL.doorPetsOut.nl);
    // Fridge sheet: header and columns.
    expect(sizeOf(NL.fridgeHeader.nl)).toBeGreaterThan(8);
    for (const key of ["colName", "colDateOfBirth", "colAllergies", "colMedication"] as const) {
      expect(sizeOf(NL[key].nl), key).toBeGreaterThan(sizeOf(NL[key].en));
    }
    // ICE cards: one bilingual contact label per card.
    const contact = r.log.filter((l) => l.text === NL.iceContact.nl);
    expect(contact.length).toBeGreaterThanOrEqual(Math.max(3, fixture.folder.people.length));
    // Dutch comes before English in drawing order on the door notice.
    const order = r.log.map((l) => l.text);
    expect(order.indexOf(NL.doorTitle.nl)).toBeLessThan(order.indexOf(NL.doorTitle.en));
  });

  it.each(nlCases)("$name: the body of the folder stays in English", ({ fixture, market }) => {
    const r = renderFixture(fixtureInput(fixture, market));
    const fridge = Array.from({ length: r.pages }, (_, i) => i + 1).find((n) => r.page(n).includes("STICK THIS SHEET ON YOUR FRIDGE"))!;
    for (let n = 1; n < fridge; n++) expect(r.page(n), `page ${n}`).not.toMatch(DUTCH);
  });
});
