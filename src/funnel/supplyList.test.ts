import { describe, it, expect } from "vitest";
import { EMPTY_CHECK, type HouseholdCheck } from "./householdCheck";
import { gaps, householdSize, supplyList, waterLabel } from "./supplyList";
import { MARKETS } from "./markets";

const check = (over: Partial<HouseholdCheck>): HouseholdCheck => ({
  ...EMPTY_CHECK,
  adults: 2,
  children: 0,
  pets: ["none"],
  medication: false,
  home: "house",
  ...over,
});

const line = (c: HouseholdCheck, id: string, market = MARKETS.nl) => supplyList(c, market).find((l) => l.id === id);

describe("72-hour supply list (BOARD_DECISIONS 3.2)", () => {
  it("water is 3 L per person per day for 3 days", () => {
    expect(line(check({ adults: 1 }), "water")?.amount).toMatch(/^9 litres/);
    expect(line(check({ adults: 2, children: 2 }), "water")?.amount).toMatch(/^36 litres \(3 L × 4 people × 3 days\)/);
  });

  it("food is 3 meals per person per day for 3 days", () => {
    expect(line(check({ adults: 2, children: 1 }), "food")?.amount).toMatch(/^27 meals/);
  });

  it("adds pets and medication lines only when they apply, without quantities", () => {
    const none = check({});
    expect(line(none, "pets")).toBeUndefined();
    expect(line(none, "medication")).toBeUndefined();
    const both = check({ pets: ["dog", "cat"], medication: true });
    expect(line(both, "pets")).toEqual({ id: "pets", item: "Food and water for your dog and cat for 3 days" });
    expect(line(both, "medication")?.amount).toBeUndefined();
  });

  it("ends with the market's official kit items, which carry no invented quantities", () => {
    for (const market of Object.values(MARKETS)) {
      const list = supplyList(check({}), market);
      expect(list.slice(-market.kitItems.length)).toEqual(market.kitItems);
      expect(market.kitItems.every((l) => !("amount" in l) && !/\d/.test(l.item))).toBe(true);
    }
  });

  it("the UK uses 3 litres per person per day, the US one gallon", () => {
    const four = check({ adults: 2, children: 2 });
    expect(line(four, "water", MARKETS.uk)?.amount).toMatch(/^36 litres \(3 L × 4 people × 3 days\)/);
    expect(line(four, "water", MARKETS.us)?.amount).toMatch(/^12 gallons \(1 gal × 4 people × 3 days\)/);
    expect(waterLabel(1, { ...MARKETS.us, water: { ...MARKETS.us.water, perPersonPerDay: 1 / 3 } })).toBe("1 gallon");
  });

  it("counts adults and children", () => {
    expect(householdSize(check({ adults: 3, children: 2 }))).toBe(5);
  });
});

describe("gaps", () => {
  it("are always exactly three", () => {
    for (const c of [
      check({}),
      check({ medication: true, children: 2, pets: ["dog"] }),
      check({ pets: ["cat"] }),
    ]) {
      expect(gaps(c, MARKETS.nl)).toHaveLength(3);
    }
  });

  it("start with the out-of-area contact and the meeting point", () => {
    expect(gaps(check({}), MARKETS.nl).map((g) => g.id)).toEqual(["out-of-area-contact", "meeting-point", "shut-offs"]);
  });

  it("put the medication list third when someone depends on medication", () => {
    expect(gaps(check({ medication: true, children: 1 }), MARKETS.nl)[2].title).toBe("Medication list missing");
    expect(gaps(check({ children: 1 }), MARKETS.nl)[2].id).toBe("children-pickup");
  });
});
