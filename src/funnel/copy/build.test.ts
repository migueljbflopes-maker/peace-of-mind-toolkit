import { describe, expect, it } from "vitest";
import { BUILD, householdLabel } from "./build";

describe("/build copy", () => {
  it("names the household as it was answered", () => {
    expect(householdLabel(1, 0, ["none"])).toBe("1 adult");
    expect(householdLabel(2, 1, ["dog"])).toBe("2 adults, 1 child and a dog");
    expect(householdLabel(6, 2, ["dog", "cat"])).toBe("6 or more adults, 2 children, a dog and a cat");
  });

  it("only promises the children's or pets' page to a household that gets one", () => {
    expect(BUILD.ready({ children: false, pets: false }).join()).not.toMatch(/A page for your/);
    expect(BUILD.ready({ children: true, pets: true })).toContain("A page for your children and pets");
  });
});
