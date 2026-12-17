import type { Folder } from "./folder";
import { parseFolder } from "./folderParse";
import { FOLDER_STORAGE_KEY, storage } from "./folderPresence";

/**
 * The Red Folder lives in this browser only (CLAUDE.md, conversion sprint
 * privacy rule). Nothing in this file talks to a server.
 */
export { FOLDER_STORAGE_KEY, SECTION_KEY, hasFolder, loadSection, saveSection } from "./folderPresence";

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
