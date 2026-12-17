import { describe, it, expect, beforeEach } from "vitest";
import { MAX_CATALOG, MAX_PEOPLE, MAX_PHOTOS, MAX_TEXT, SECTIONS, catalogOf, emptyFolder, withPhoto } from "./folder";
import { parseFolder } from "./folderParse";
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

describe("document catalog (05 Documents, 2026-12-17): text in the folder, photos elsewhere", () => {
  const entry = (n: number, photo = true) => ({
    id: `entry-${String(n).padStart(4, "0")}-test`,
    title: `Document ${n}`,
    kept: "Grey box",
    expiry: "2030-01",
    photo: photo ? { w: 1200, h: 900, rotation: 0 as const } : null,
  });

  it("a folder that never used it has no catalog key, and reads as empty", () => {
    const folder = emptyFolder(1);
    expect(folder.documents).toEqual({ originalsLocation: "", copies: "" });
    expect(parseFolder(JSON.parse(JSON.stringify(folder)))!.documents).not.toHaveProperty("catalog");
    expect(catalogOf(folder)).toEqual([]);
  });

  it("round-trips entries with and without a photo", () => {
    const folder = emptyFolder(1);
    folder.documents.catalog = [entry(1), { ...entry(2, false), expiry: "", kept: "" }, { ...entry(3), photo: { w: 640, h: 1200, rotation: 270 } }];
    const back = parseFolder(JSON.parse(JSON.stringify(folder)))!;
    expect(back.documents.catalog).toEqual(folder.documents.catalog);
    expect(withPhoto(back).map((e) => e.id)).toEqual([entry(1).id, entry(3).id]);
  });

  it("cleans what it reads: bad ids, months, sizes and rotations, duplicates, extra keys", () => {
    const back = parseFolder({
      documents: {
        catalog: [
          { ...entry(1), expiry: "2030-13", photo: { w: 1200, h: 900, rotation: 45 }, bytes: "AAAA" },
          { ...entry(1) },
          { ...entry(2), id: "../../etc" },
          { ...entry(3), title: "x".repeat(5000), photo: { w: -1, h: 900, rotation: 0 } },
          "nonsense",
        ],
      },
    })!;
    const catalog = back.documents.catalog!;
    expect(catalog.map((e) => e.id)).toEqual([entry(1).id, entry(3).id]);
    expect(catalog[0]).toEqual({ ...entry(1), expiry: "", photo: { w: 1200, h: 900, rotation: 0 } });
    expect(catalog[0]).not.toHaveProperty("bytes");
    expect(catalog[1].title.length).toBe(MAX_TEXT);
    expect(catalog[1].photo).toBeNull();
  });

  it(`keeps at most ${MAX_CATALOG} entries and ${MAX_PHOTOS} photos`, () => {
    const back = parseFolder({ documents: { catalog: Array.from({ length: 30 }, (_, i) => entry(i + 1)) } })!;
    expect(back.documents.catalog).toHaveLength(MAX_CATALOG);
    expect(withPhoto(back)).toHaveLength(MAX_PHOTOS);
  });
});

describe("hasFolder (the landing's call to action)", () => {
  beforeEach(() => localStorage.clear());
  it("agrees with loadFolder on what counts as a stored folder", async () => {
    const { hasFolder } = await import("./folderStorage");
    for (const raw of [null, "", "{", "null", "42", '"x"', "{}", "[]", JSON.stringify(emptyFolder(2))]) {
      if (raw === null) localStorage.removeItem(FOLDER_STORAGE_KEY);
      else localStorage.setItem(FOLDER_STORAGE_KEY, raw);
      expect(hasFolder(), String(raw)).toBe(loadFolder() !== null);
    }
  });
});
