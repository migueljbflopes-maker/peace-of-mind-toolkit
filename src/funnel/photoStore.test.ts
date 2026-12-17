import { beforeEach, describe, expect, it } from "vitest";
import type { CatalogEntry } from "./folder";
import { FOLDER_STORAGE_KEY, saveFolder } from "./folderStorage";
import { emptyFolder } from "./folder";
import { clearPhotos, deletePhoto, getPhoto, getThumb, photoIds, photosAvailable, putPhoto, reconcile, type StoredImage } from "./photoStore";

const image = (size: number, w = 1200, h = 900): StoredImage => ({ bytes: new Uint8Array(size).fill(7).buffer, type: "image/jpeg", w, h });
const entry = (id: string, photo = true): CatalogEntry => ({ id, title: id, kept: "", expiry: "", photo: photo ? { w: 1200, h: 900, rotation: 0 } : null });

describe("photo store: document photos in this browser's IndexedDB only", () => {
  beforeEach(async () => {
    await clearPhotos();
    localStorage.clear();
  });

  it("keeps a photo and its thumbnail by entry id", async () => {
    expect(await photosAvailable()).toBe(true);
    expect(await putPhoto("entry-aaaa-1", image(1000), image(100, 320, 240))).toBe(true);
    const photo = await getPhoto("entry-aaaa-1");
    expect(photo?.bytes.byteLength).toBe(1000);
    expect(photo).toMatchObject({ type: "image/jpeg", w: 1200, h: 900 });
    expect((await getThumb("entry-aaaa-1"))?.w).toBe(320);
    expect(await getPhoto("entry-missing")).toBeNull();
  });

  it("never writes photo bytes to local storage, even with the folder saved", async () => {
    await putPhoto("entry-aaaa-1", image(50_000), image(5_000, 320, 240));
    const folder = emptyFolder(1);
    folder.documents.catalog = [entry("entry-aaaa-1")];
    saveFolder(folder);
    const everything = Object.keys(localStorage).map((k) => localStorage.getItem(k) ?? "").join("");
    expect(everything.length).toBeLessThan(2_000);
    expect(localStorage.getItem(FOLDER_STORAGE_KEY)).not.toMatch(/bytes|base64|data:image/);
  });

  it("deletes one photo, or all of them", async () => {
    await putPhoto("entry-aaaa-1", image(10), image(1));
    await putPhoto("entry-aaaa-2", image(10), image(1));
    await deletePhoto("entry-aaaa-1");
    expect(await photoIds()).toEqual(["entry-aaaa-2"]);
    expect(await getThumb("entry-aaaa-1")).toBeNull();
    await clearPhotos();
    expect(await photoIds()).toEqual([]);
    expect(await getThumb("entry-aaaa-2")).toBeNull();
  });

  it("reconcile deletes photos no entry names and drops photos this browser does not have", async () => {
    await putPhoto("entry-kept-01", image(10), image(1));
    await putPhoto("entry-orphan-1", image(10), image(1));
    const catalog = [entry("entry-kept-01"), entry("entry-other-device"), entry("entry-text-only", false)];
    const back = await reconcile(catalog);
    expect(await photoIds()).toEqual(["entry-kept-01"]);
    expect(back.map((e) => !!e.photo)).toEqual([true, false, false]);
    expect(back[0]).toBe(catalog[0]);
  });

  it("reconcile also deletes bytes left behind by an entry whose photo was removed", async () => {
    await putPhoto("entry-was-photo", image(10), image(1));
    const catalog = [entry("entry-was-photo", false)];
    expect(await reconcile(catalog)).toBe(catalog);
    expect(await photoIds()).toEqual([]);
  });

  it("reconcile returns the same catalog when nothing changed", async () => {
    await putPhoto("entry-kept-01", image(10), image(1));
    const catalog = [entry("entry-kept-01")];
    expect(await reconcile(catalog)).toBe(catalog);
  });
});
