/**
 * Whether a folder is stored in this browser, and which builder section was
 * open, for the landing's call to action. Nothing here parses the folder,
 * so the landing's initial script stays small (e2e/preview-lazy.spec.ts).
 * Nothing in this file talks to a server.
 */
export const FOLDER_STORAGE_KEY = "amiready.funnel.folder.v1";

export function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** What loadFolder() would return non-null for, without rebuilding the folder. */
export function hasFolder(): boolean {
  const raw = storage()?.getItem(FOLDER_STORAGE_KEY);
  if (!raw) return false;
  try {
    const value: unknown = JSON.parse(raw);
    return !!value && typeof value === "object";
  } catch {
    return false;
  }
}

/** Which builder section (0 to 4) the visitor was on, so /folder reopens it. */
export const SECTION_KEY = "amiready.funnel.folder.section.v1";

export function loadSection(total: number): number {
  const n = Number(storage()?.getItem(SECTION_KEY));
  return Number.isInteger(n) && n >= 0 && n < total ? n : 0;
}

export function saveSection(n: number) {
  try {
    storage()?.setItem(SECTION_KEY, String(n));
  } catch {
    // Not essential: /folder reopens at section 1.
  }
}
