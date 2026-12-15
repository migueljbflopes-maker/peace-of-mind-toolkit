import type { HouseholdCheck } from "../householdCheck";

/** The six sections of the PDF, in the Board's order (section 4). */
export const SECTION_TITLES = [
  "People",
  "Contacts",
  "Plan A and Plan B",
  "72-hour supply list",
  "Documents",
  "House",
] as const;

/** Emergency number to print, by country (EU and most of Europe: 112). */
export function emergencyNumber(country: string): string {
  switch (country) {
    case "US":
    case "CA":
      return "911";
    case "AU":
      return "000";
    case "NZ":
      return "111";
    case "GB":
      return "999 or 112";
    default:
      return "112";
  }
}

const PARTICLES = new Set(["de", "der", "den", "van", "ten", "ter", "te", "'t", "het", "von", "zu", "da", "das", "do", "dos", "di", "du", "la", "le", "del"]);

/**
 * "The Jansen household", from the first person's last name, keeping
 * lowercase name particles ("Anna de Boer" → "The de Boer household").
 */
export function householdName(firstPersonName: string): string {
  const parts = firstPersonName.trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return "Our household";
  let start = parts.length - 1;
  while (start > 1 && PARTICLES.has(parts[start - 1])) start--;
  return `The ${parts.slice(start).join(" ")} household`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

/** yyyy-mm-dd → "2 March 1984". */
export function formatBirthDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  return formatDate(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])));
}

/** Common documents to copy into the folder (Documents page tick list). */
export const DOCUMENTS_TO_COPY = [
  "Passports or ID cards",
  "Health insurance cards",
  "Home and contents insurance policy",
  "Medication list and prescriptions",
  "Rental contract or deed of the house",
  "Bank and credit card helpline numbers",
] as const;

/**
 * Turning on the phone's own emergency features. Menu names differ between
 * Android makers, so the Android steps say where to search.
 */
export const PHONE_SOS = {
  iphone: [
    "Settings > Emergency SOS: turn on Call with Hold and Release, or Call with 5 Presses.",
    "Health app > your picture > Medical ID: add allergies, medication and blood type.",
    "In Medical ID, add Emergency Contacts and turn on Show When Locked.",
  ],
  android: [
    "Settings > Safety & emergency (on some phones: search Settings for \"SOS\").",
    "Turn on Emergency SOS: pressing the power button 5 times calls for help.",
    "Add medical information and emergency contacts, and allow them on the lock screen.",
  ],
} as const;

export interface PdfInput {
  check: HouseholdCheck;
  updatedAt: Date;
}
