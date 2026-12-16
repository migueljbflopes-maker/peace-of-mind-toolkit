import { describe, it, expect, beforeEach } from "vitest";
import { MAX_PEOPLE, MAX_TEXT, SECTIONS, emptyFolder, parseFolder } from "./folder";
import { FOLDER_STORAGE_KEY, loadFolder, saveFolder } from "./folderStorage";

describe("Red Folder model (BOARD_DECISIONS 3.3)", () => {
  it("has the five Board sections in order", () => {
    expect(SECTIONS.map((s) => s.title)).toEqual(["People", "Contacts", "Plan A and Plan B", "Documents", "House"]);
  });

  it("starts with one person per household member, three local contacts and one out-of-area", () => {
    const folder = emptyFolder(4);
    expect(folder.people).toHaveLength(4);
    expect(folder.localContacts).toHaveLength(3);
    expect(folder.outOfAreaContact).toEqual({ name: "", phone: "", relation: "" });
    expect(emptyFolder(0).people).toHaveLength(1);
    expect(emptyFolder(99).people).toHaveLength(MAX_PEOPLE);
  });

  it("round-trips a filled folder", () => {
    const folder = emptyFolder(1);
    folder.people[0] = { name: "Anna Jansen", dateOfBirth: "1984-03-02", allergies: "penicillin", medication: "Metformin 500 mg", bloodType: "A+", needs: [] };
    folder.outOfAreaContact = { name: "Piet", phone: "+31 6 1234 5678", relation: "brother" };
    folder.plans.leave.destination = "Zwolle";
    folder.homeAddress = "Lindengracht 42, Amsterdam";
    expect(parseFolder(JSON.parse(JSON.stringify(folder)))).toEqual(folder);
  });

  it("Red Folder v2: keeps the optional support needs, pets and neighbours, and cleans them", () => {
    const folder = emptyFolder(1);
    folder.people[0].needs = ["mobility", "vision"];
    folder.pets = [{ name: "Bram", species: "Dog" }];
    folder.neighbours.weCheckOn[0] = { name: "Ingrid", phone: "06 1234 5601", relation: "" };
    expect(parseFolder(JSON.parse(JSON.stringify(folder)))).toEqual(folder);
    const dirty = parseFolder({ people: [{ needs: ["mobility", "telepathy", 3] }], pets: "dog", neighbours: { weCheckOn: "x" } })!;
    expect(dirty.people[0].needs).toEqual(["mobility"]);
    expect(dirty.pets).toEqual([]);
    expect(dirty.neighbours.weCheckOn).toEqual([{ name: "", phone: "", relation: "" }, { name: "", phone: "", relation: "" }]);
    // A folder saved before v2 reads back with the new fields empty.
    const old = parseFolder({ people: [{ name: "Anna" }] })!;
    expect(old.people[0].needs).toEqual([]);
    expect(old.pets).toEqual([]);
  });

  it("cleans stored data: unknown keys dropped, bad values emptied, text capped", () => {
    const parsed = parseFolder({
      people: [{ name: "x".repeat(MAX_TEXT + 50), dateOfBirth: "yesterday", bloodType: "Z", ssn: "123" }],
      localContacts: "nope",
      extra: { anything: true },
    })!;
    expect(parsed.people[0].name).toHaveLength(MAX_TEXT);
    expect(parsed.people[0].dateOfBirth).toBe("");
    expect(parsed.people[0].bloodType).toBe("");
    expect(parsed.people[0]).not.toHaveProperty("ssn");
    expect(parsed).not.toHaveProperty("extra");
    expect(parsed.localContacts).toHaveLength(3);
    expect(parsed.homeAddress).toBe("");
    expect(parseFolder({ homeAddress: 42 })!.homeAddress).toBe("");
    expect(parseFolder(null)).toBeNull();
  });
});

describe("folder storage", () => {
  beforeEach(() => localStorage.clear());

  it("saves to and loads from this browser", () => {
    const folder = emptyFolder(2);
    folder.house.water = "Under the stairs";
    expect(saveFolder(folder)).toBe(true);
    expect(localStorage.getItem(FOLDER_STORAGE_KEY)).toContain("Under the stairs");
    expect(loadFolder()).toEqual(folder);
  });

  it("returns nothing for corrupt storage", () => {
    localStorage.setItem(FOLDER_STORAGE_KEY, "{");
    expect(loadFolder()).toBeNull();
  });
});
