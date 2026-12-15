import { parseFolder, type Folder } from "./folder";

/**
 * The Red Folder lives in this browser only (CLAUDE.md, conversion sprint
 * privacy rule). Nothing in this file talks to a server.
 */
export const FOLDER_STORAGE_KEY = "amiready.funnel.folder.v1";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function loadFolder(): Folder | null {
  const raw = storage()?.getItem(FOLDER_STORAGE_KEY);
  if (!raw) return null;
  try {
    return parseFolder(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Saves the folder. Returns false if the browser refused (storage full or disabled). */
export function saveFolder(folder: Folder): boolean {
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(FOLDER_STORAGE_KEY, JSON.stringify(folder));
    return true;
  } catch {
    return false;
  }
}
