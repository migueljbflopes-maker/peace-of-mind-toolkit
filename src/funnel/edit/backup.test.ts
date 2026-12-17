import { describe, expect, it } from "vitest";
import { BACKUP_KIND, backupFileName, makeBackup, parseBackup } from "./backup";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";

describe("local backup (.json) of the folder: made and read on this device only", () => {
  it("round-trips the folder and the household check", () => {
    const json = makeBackup(JANSEN_FOLDER, JANSEN_CHECK, new Date("2026-12-16T10:00:00Z"));
    const back = parseBackup(json);
    expect(back).not.toBeNull();
    expect(back!.folder).toEqual(JANSEN_FOLDER);
    expect(back!.check).toEqual(JANSEN_CHECK);
    expect(JSON.parse(json).kind).toBe(BACKUP_KIND);
  });

  it("holds no purchase data: no token, session or payment", () => {
    const json = makeBackup(JANSEN_FOLDER, JANSEN_CHECK, new Date());
    expect(json).not.toMatch(/token|session|purchase|stripe|paid/i);
  });

  it("refuses files that are not a Red Folder backup, and cleans what it reads", () => {
    for (const bad of ["", "{", "[]", JSON.stringify({ kind: "something else", folder: {} }), JSON.stringify({ kind: BACKUP_KIND })]) {
      expect(parseBackup(bad), bad).toBeNull();
    }
    const dirty = JSON.parse(makeBackup(JANSEN_FOLDER, JANSEN_CHECK, new Date()));
    dirty.folder.people[0].name = "x".repeat(5000);
    dirty.folder.evil = "<script>";
    const back = parseBackup(JSON.stringify(dirty))!;
    expect(back.folder.people[0].name.length).toBeLessThanOrEqual(500);
    expect(back.folder).not.toHaveProperty("evil");
  });

  it("names the file after the date, not the household", () => {
    expect(backupFileName(new Date("2026-12-16T10:00:00Z"))).toBe("red-folder-backup-2026-12-16.json");
  });
});

describe("backup v2: the document catalog goes in, the photos never do", () => {
  it("keeps the catalog text and photo size, and no image bytes", () => {
    const folder = structuredClone(JANSEN_FOLDER);
    folder.documents.catalog = [
      { id: "entry-0001-passport", title: "Passport", kept: "Grey box", expiry: "2031-04", photo: { w: 1200, h: 850, rotation: 90 } },
      { id: "entry-0002-insurance", title: "Health insurance", kept: "", expiry: "", photo: null },
    ];
    const json = makeBackup(folder, JANSEN_CHECK, new Date("2026-12-17T10:00:00Z"));
    expect(JSON.parse(json).version).toBe(2);
    expect(parseBackup(json)!.folder.documents.catalog).toEqual(folder.documents.catalog);
    expect(json).not.toMatch(/bytes|base64|data:image|blob:/i);
    expect(json.length).toBeLessThan(10_000);
  });

  it("still opens a version 1 file", () => {
    const v1 = JSON.parse(makeBackup(JANSEN_FOLDER, JANSEN_CHECK, new Date()));
    v1.version = 1;
    expect(parseBackup(JSON.stringify(v1))!.folder).toEqual(JANSEN_FOLDER);
  });
});
