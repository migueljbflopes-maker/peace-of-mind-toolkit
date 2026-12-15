import { describe, it, expect } from "vitest";
import { EMPTY_CHECK, type HouseholdCheck } from "./householdCheck";
import { BASE_ITEMS, gaps, householdSize, supplyList } from "./supplyList";

const check = (over: Partial<HouseholdCheck>): HouseholdCheck => ({
  ...EMPTY_CHECK,
  adults: 2,
  children: 0,
  pets: ["none"],
  medication: false,
  home: "house",
  ...over,
});

const line = (c: HouseholdCheck, id: string) => supplyList(c).find((l) => l.id === id);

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

  it("ends with the official kit items, which carry no invented quantities", () => {
    const list = supplyList(check({}));
    expect(list.slice(-BASE_ITEMS.length)).toEqual(BASE_ITEMS);
    expect(BASE_ITEMS.every((l) => l.amount === undefined && !/\d/.test(l.item))).toBe(true);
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
      expect(gaps(c)).toHaveLength(3);
    }
  });

  it("start with the out-of-area contact and the meeting point", () => {
    expect(gaps(check({})).map((g) => g.id)).toEqual(["out-of-area-contact", "meeting-point", "shut-offs"]);
  });

  it("put the medication list third when someone depends on medication", () => {
    expect(gaps(check({ medication: true, children: 1 }))[2].title).toBe("Medication list missing");
    expect(gaps(check({ children: 1 }))[2].id).toBe("children-pickup");
  });
});
