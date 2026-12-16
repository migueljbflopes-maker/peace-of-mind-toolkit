import { describe, expect, it } from "vitest";
import data from "./regions.json";
import { SAFETY_REGIONS, frequencyList, isPostcode4, postcodeFromAddress, regionForPostcode } from "./regions";

describe("V2-3 local data for the Netherlands", () => {
  it("has the 25 safety regions, each with its official website and a source", () => {
    const regions = Object.values(SAFETY_REGIONS);
    expect(regions).toHaveLength(25);
    for (const r of regions) {
      expect(r.regionUrl).toMatch(/^https:\/\//);
      expect(r.sourceUrl).toMatch(/^https:\/\//);
      expect(r.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("names a calamity broadcaster only with a source, and gives frequencies as the source lists them", () => {
    for (const r of Object.values(SAFETY_REGIONS)) {
      const radio = r.calamiteitenzender;
      if (!radio) continue;
      expect(radio.sourceUrl).toMatch(/^https:\/\//);
      expect(radio.frequencySourceUrl).toMatch(/^https:\/\//);
      expect(radio.frequencies.length).toBeGreaterThan(0);
      for (const f of radio.frequencies) {
        expect(f.mhz).toMatch(/^\d{2,3}\.\d$/);
        expect(f.place.trim()).not.toBe("");
      }
    }
  });

  it("only maps postcodes to regions that exist", () => {
    for (const [pc, id] of Object.entries(data.postcodes as Record<string, string>)) {
      expect(isPostcode4(pc), pc).toBe(true);
      expect(SAFETY_REGIONS[id], pc).toBeDefined();
    }
  });

  it("takes the PC4 table from CBS, with its source and date, and leaves out a PC4 split across two regions", () => {
    const src = data.postcodesSource as { sourceUrl: string; regionSourceUrl: string; checkedOn: string; excluded: string[] };
    expect(src.sourceUrl).toMatch(/^https:\/\/www\.cbs\.nl\//);
    expect(src.regionSourceUrl).toMatch(/^https:\/\/opendata\.cbs\.nl\//);
    expect(src.checkedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const table = data.postcodes as Record<string, string>;
    expect(Object.keys(table).length).toBeGreaterThan(4000);
    expect(new Set(Object.values(table)).size).toBe(25);
    for (const pc of src.excluded) expect(table[pc], pc).toBeUndefined();
  });

  it("finds the region for known postcodes from the bundled table, and nothing for 0000", () => {
    expect(regionForPostcode("5616")?.name).toBe("Brabant-Zuidoost");
    expect(regionForPostcode("1011")?.name).toBe("Amsterdam-Amstelland");
    expect(regionForPostcode("3581")?.name).toBe("Utrecht");
    expect(regionForPostcode("9711")?.name).toBe("Groningen");
    expect(regionForPostcode("6211")?.name).toBe("Zuid-Limburg");
    expect(regionForPostcode("0000")).toBeNull();
  });

  it("looks a postcode up only when it is exactly 4 digits and known", () => {
    const table = { "3581": "utrecht" };
    expect(regionForPostcode("3581", table)?.name).toBe("Utrecht");
    expect(regionForPostcode(" 3581 ", table)?.name).toBe("Utrecht");
    for (const bad of ["", "358", "35811", "3581AB", "abcd", "9999"]) expect(regionForPostcode(bad, table), bad).toBeNull();
  });

  it("suggests the 4 digits from a Dutch address, and nothing from others", () => {
    expect(postcodeFromAddress("Kastanjelaan 7, 3581 AB Utrecht")).toBe("3581");
    expect(postcodeFromAddress("Lindengracht 42, 1015KK Amsterdam")).toBe("1015");
    expect(postcodeFromAddress("1847 Maple Avenue, Columbus, OH 43215")).toBe("");
    expect(postcodeFromAddress("27 Ashworth Grove, Leeds LS6 3QT")).toBe("");
  });

  it("prints every official frequency, never one picked for the address", () => {
    const gelderland = SAFETY_REGIONS["gelderland-midden"].calamiteitenzender!;
    expect(frequencyList(gelderland)).toBe("FM 88.9 Arnhem · 103.5 Ugchelen · 90.4 Ruurlo · 89.1 Megen · 99.6 Zaltbommel");
  });
});
