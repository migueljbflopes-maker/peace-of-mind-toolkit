import { describe, it, expect, beforeEach } from "vitest";
import {
  EMPTY_CHECK,
  HOUSEHOLD_STEPS,
  applyAnswer,
  canBuildFolder,
  isCheckComplete,
  parseCheck,
  toStepAnswers,
} from "./householdCheck";
import { CHECK_STORAGE_KEY, loadCheck, saveCheck } from "./storage";

describe("household check (docs/BOARD_DECISIONS.md 3.1)", () => {
  it("has exactly the eight Board questions, in order (gas and car: Red Folder v2)", () => {
    expect(HOUSEHOLD_STEPS.map((s) => s.id)).toEqual(["country", "adults", "children", "pets", "medication", "home", "hasGas", "hasCar"]);
    expect(HOUSEHOLD_STEPS[6].options?.map((o) => o.value)).toEqual(["yes", "no"]);
    expect(HOUSEHOLD_STEPS[7].options?.map((o) => o.value)).toEqual(["yes", "no"]);
  });

  it("asks for the country only: no city, no postal code", () => {
    const fieldKeys = HOUSEHOLD_STEPS.flatMap((s) => (s.fields ?? []).map((f) => f.key));
    expect(fieldKeys).toEqual(["country"]);
    expect(JSON.stringify(HOUSEHOLD_STEPS)).not.toMatch(/city|postal/i);
  });

  it("defaults the country to NL", () => {
    expect(EMPTY_CHECK.country).toBe("NL");
  });

  it("offers apartment and house, and none / dog / cat / other", () => {
    expect(HOUSEHOLD_STEPS[5].options?.map((o) => o.value)).toEqual(["apartment", "house"]);
    expect(HOUSEHOLD_STEPS[3].options?.map((o) => o.value)).toEqual(["none", "dog", "cat", "other"]);
  });

  it("is complete only when all eight are answered", () => {
    let check = { ...EMPTY_CHECK };
    const answers: [string, string | string[]][] = [
      ["adults", "2"],
      ["children", "0"],
      ["pets", ["dog", "cat"]],
      ["medication", "no"],
    ];
    for (const [k, v] of answers) {
      check = applyAnswer(check, k, v);
      expect(isCheckComplete(check)).toBe(false);
    }
    check = applyAnswer(check, "home", "house");
    check = applyAnswer(check, "hasGas", "yes");
    expect(isCheckComplete(check)).toBe(false);
    check = applyAnswer(check, "hasCar", "no");
    expect(isCheckComplete(check)).toBe(true);
    expect(check).toEqual({ country: "NL", adults: 2, children: 0, pets: ["dog", "cat"], medication: false, home: "house", hasGas: true, hasCar: false });
  });

  it("a check saved before gas and car were asked still builds the PDF, but /start asks the two new questions", () => {
    const old = parseCheck({ country: "NL", adults: 2, children: 0, pets: ["none"], medication: false, home: "house" });
    expect(old.hasGas).toBeNull();
    expect(isCheckComplete(old)).toBe(false);
    expect(canBuildFolder(old)).toBe(true);
    expect(canBuildFolder({ ...old, home: null })).toBe(false);
  });

  it("ignores values the questions do not offer", () => {
    let check = applyAnswer(EMPTY_CHECK, "adults", "0");
    expect(check.adults).toBeNull();
    check = applyAnswer(check, "home", "castle");
    expect(check.home).toBeNull();
    check = applyAnswer(check, "city", "Eindhoven");
    expect(check).not.toHaveProperty("city");
  });

  it("round-trips through the string answers WizardStep uses", () => {
    const check = parseCheck({ country: "BE", adults: 3, children: 1, pets: ["none"], medication: true, home: "apartment", hasGas: false, hasCar: true });
    const strings = toStepAnswers(check);
    let back = { ...EMPTY_CHECK };
    for (const [k, v] of Object.entries(strings)) back = applyAnswer(back, k, v);
    expect(back).toEqual(check);
  });

  it("drops anything unknown from stored data", () => {
    expect(parseCheck({ country: "NL", city: "Utrecht", postal_code: "3511", adults: 99 })).toEqual(EMPTY_CHECK);
    expect(parseCheck("garbage")).toEqual(EMPTY_CHECK);
  });
});

describe("check storage", () => {
  beforeEach(() => localStorage.clear());

  it("keeps the answers in this browser and reads them back", () => {
    const check = { ...EMPTY_CHECK, adults: 2, home: "house" as const };
    saveCheck(check);
    expect(JSON.parse(localStorage.getItem(CHECK_STORAGE_KEY)!)).toEqual(check);
    expect(loadCheck()).toEqual(check);
  });

  it("starts empty on corrupt storage", () => {
    localStorage.setItem(CHECK_STORAGE_KEY, "{not json");
    expect(loadCheck()).toEqual(EMPTY_CHECK);
  });
});

describe("/start intro", () => {
  it("names the number of questions the check actually asks", async () => {
    const { START } = await import("./copy/en");
    const words = ["Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
    expect(START.intro.startsWith(`${words[HOUSEHOLD_STEPS.length]} quick questions.`)).toBe(true);
  });
});
