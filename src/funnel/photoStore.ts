import type { CatalogEntry } from "./folder";

/**
 * Photos of documents attached in /folder (05 Documents, 2026-12-17). The
 * resized JPEG and its thumbnail are kept in this browser's IndexedDB only:
 * never in local storage, never in the backup file, never sent anywhere.
 * The folder keeps the text of each catalog entry; this store keeps the
 * bytes, keyed by the entry's id. Nothing in this file talks to a server.
 *
 * Bytes are stored as ArrayBuffers rather than Blobs: older iOS Safari
 * versions lost Blobs kept in IndexedDB.
 */
export const PHOTO_DB = "amiready-photos";
const VERSION = 1;
const PHOTOS = "photos";
const THUMBS = "thumbs";

export interface StoredImage {
  bytes: ArrayBuffer;
  type: string;
  w: number;
  h: number;
}

let opening: Promise<IDBDatabase | null> | null = null;

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

/** The database, or null when this browser has no usable IndexedDB (photos are then not offered). */
function db(): Promise<IDBDatabase | null> {
  if (opening) return opening;
  opening = new Promise<IDBDatabase | null>((resolve) => {
    let idb: IDBFactory | undefined;
    try {
      idb = typeof indexedDB === "undefined" ? undefined : indexedDB;
    } catch {
      idb = undefined;
    }
    if (!idb) return resolve(null);
    let open: IDBOpenDBRequest;
    try {
      open = idb.open(PHOTO_DB, VERSION);
    } catch {
      return resolve(null);
    }
    open.onupgradeneeded = () => {
      const d = open.result;
      if (!d.objectStoreNames.contains(PHOTOS)) d.createObjectStore(PHOTOS);
      if (!d.objectStoreNames.contains(THUMBS)) d.createObjectStore(THUMBS);
    };
    open.onsuccess = () => {
      const d = open.result;
      // Another tab upgrading or deleting the database: let it, and open again next time.
      d.onversionchange = () => {
        d.close();
        opening = null;
      };
      resolve(d);
    };
    open.onerror = () => resolve(null);
    open.onblocked = () => resolve(null);
  });
  return opening;
}

/** Whether photos can be kept in this browser. */
export async function photosAvailable(): Promise<boolean> {
  return (await db()) !== null;
}

/** Stores an entry's photo and thumbnail, replacing any earlier one. False if the browser refused (quota, private mode). */
export async function putPhoto(id: string, photo: StoredImage, thumb: StoredImage): Promise<boolean> {
  const d = await db();
  if (!d) return false;
  try {
    const tx = d.transaction([PHOTOS, THUMBS], "readwrite");
    tx.objectStore(PHOTOS).put(photo, id);
    tx.objectStore(THUMBS).put(thumb, id);
    await done(tx);
    return true;
  } catch {
    return false;
  }
}

async function get(store: string, id: string): Promise<StoredImage | null> {
  const d = await db();
  if (!d) return null;
  try {
    const value = await request(d.transaction(store, "readonly").objectStore(store).get(id));
    // Not `instanceof`: an ArrayBuffer read back can come from another realm.
    const bytes = (value as StoredImage | undefined)?.bytes;
    return Object.prototype.toString.call(bytes) === "[object ArrayBuffer]" ? (value as StoredImage) : null;
  } catch {
    return null;
  }
}

/** The resized photo (about 1200 px on its longer side), for the PDF. */
export const getPhoto = (id: string) => get(PHOTOS, id);
/** The thumbnail (about 320 px), for /folder and the blurred preview. */
export const getThumb = (id: string) => get(THUMBS, id);

/** Ids of every photo kept in this browser. */
export async function photoIds(): Promise<string[]> {
  const d = await db();
  if (!d) return [];
  try {
    const keys = await request(d.transaction(PHOTOS, "readonly").objectStore(PHOTOS).getAllKeys());
    return keys.filter((k): k is string => typeof k === "string");
  } catch {
    return [];
  }
}

async function remove(ids: string[] | null): Promise<void> {
  const d = await db();
  if (!d) return;
  const tx = d.transaction([PHOTOS, THUMBS], "readwrite");
  for (const store of [tx.objectStore(PHOTOS), tx.objectStore(THUMBS)]) {
    if (ids === null) store.clear();
    else ids.forEach((id) => store.delete(id));
  }
  await done(tx);
}

export const deletePhoto = (id: string) => remove([id]);

/** "Remove all photos from this device". */
export const clearPhotos = () => remove(null);

/**
 * Puts the catalog and the stored photos back in step: deletes photos that no
 * entry with a photo names (an entry or photo removed, a backup restored) and drops the photo from
 * entries whose bytes are not in this browser (a backup opened on another
 * device). Returns the catalog to keep; the same array when nothing changed.
 */
export async function reconcile(catalog: CatalogEntry[]): Promise<CatalogEntry[]> {
  const d = await db();
  const stored = new Set(await photoIds());
  // Bytes of an entry whose photo was removed go too, in case that delete failed.
  const named = new Set(catalog.filter((e) => e.photo).map((e) => e.id));
  const orphans = [...stored].filter((id) => !named.has(id));
  if (d && orphans.length) await remove(orphans).catch(() => undefined);
  const missing = catalog.some((e) => e.photo && !stored.has(e.id));
  return missing ? catalog.map((e) => (e.photo && !stored.has(e.id) ? { ...e, photo: null } : e)) : catalog;
}
