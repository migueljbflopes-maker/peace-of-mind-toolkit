import { describe, expect, it } from "vitest";
import { nextSirenTest } from "./siren";

const at = (iso: string) => nextSirenTest(new Date(iso));

describe("the next Dutch siren test", () => {
  it("is the first Monday of the month at 12:00, Dutch time", () => {
    expect(at("2026-12-25T10:00:00Z")).toBe("Monday 4 January");
    expect(at("2027-01-04T10:59:00Z")).toBe("Monday 4 January");
    expect(at("2027-01-04T11:00:00Z")).toBe("Monday 1 February");
    // Already Tuesday in the Netherlands.
    expect(at("2027-02-01T23:30:00Z")).toBe("Monday 1 March");
  });
  it("skips holidays: New Year's Day, Easter Monday and Whit Monday", () => {
    expect(at("2028-12-31T10:00:00Z")).toBe("Monday 5 February");
    expect(at("2029-03-20T10:00:00Z")).toBe("Monday 7 May");
    expect(at("2028-06-01T10:00:00Z")).toBe("Monday 3 July");
  });
  it("skips 4 May, and names no date when it would be 5 May: the rule is not clear to us", () => {
    expect(at("2026-05-01T10:00:00Z")).toBe("Monday 1 June");
    expect(at("2031-05-01T10:00:00Z")).toBeNull();
  });
});
