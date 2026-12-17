import type { Folder } from "../folder";
import { parseFolder } from "../folderParse";
import { parseCheck, type HouseholdCheck } from "../householdCheck";

/**
 * A backup of the folder as a .json file the visitor saves and opens
 * themselves, to move to another device or survive cleared browser data
 * (feedback 2026-12-16). Made and read in this browser: no network, and it
 * holds the answers only, never anything about the purchase.
 *
 * Version 2 (2026-12-17) adds the text of the document catalog. The photos
 * themselves stay in this browser's IndexedDB (photoStore.ts) and are never
 * written to the file, so it stays small; on another device the entries come
 * back without their photos.
 */
export const BACKUP_KIND = "amiready-red-folder-backup";
const VERSION = 2;

export function makeBackup(folder: Folder, check: HouseholdCheck, now: Date): string {
  return JSON.stringify({ kind: BACKUP_KIND, version: VERSION, savedOn: now.toISOString().slice(0, 10), check, folder }, null, 2);
}

/** The folder and check from a backup file, cleaned like stored data; null for anything else. */
export function parseBackup(text: string): { folder: Folder; check: HouseholdCheck } | null {
  try {
    const raw = JSON.parse(text) as { kind?: unknown; folder?: unknown; check?: unknown } | null;
    if (!raw || typeof raw !== "object" || raw.kind !== BACKUP_KIND || !raw.folder || !raw.check) return null;
    const folder = parseFolder(raw.folder);
    if (!folder) return null;
    return { folder, check: parseCheck(raw.check) };
  } catch {
    return null;
  }
}

export function backupFileName(now: Date): string {
  return `red-folder-backup-${now.toISOString().slice(0, 10)}.json`;
}
