import { describe, expect, it } from "vitest";
import { parseSupplyListRequest } from "./request";

describe("send-supply-list input (data-inventory: leads)", () => {
  it("keeps exactly email, country, household size and market", () => {
    expect(parseSupplyListRequest({ email: " a@b.nl ", country: "NL", householdSize: 4, market: "nl", city: "Utrecht", pets: ["dog"] })).toEqual({
      email: "a@b.nl",
      country: "NL",
      householdSize: 4,
      market: "nl",
    });
  });

  it("refuses anything malformed", () => {
    for (const bad of [
      null,
      { email: "nope", country: "NL", householdSize: 2 },
      { email: "a@b.nl", country: "nl", householdSize: 2 },
      { email: "a@b.nl", country: "NL", householdSize: 0 },
      { email: "a@b.nl", country: "NL", householdSize: 13 },
      { email: "a@b.nl", country: "NL", householdSize: 2.5 },
    ]) {
      expect(parseSupplyListRequest(bad), JSON.stringify(bad)).toBeNull();
    }
    expect(parseSupplyListRequest({ email: "a@b.nl", country: "GB", householdSize: 2, market: "zz" })?.market).toBe("nl");
  });
});
