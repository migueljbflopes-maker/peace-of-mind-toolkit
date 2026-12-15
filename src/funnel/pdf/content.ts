import type { HouseholdCheck } from "../householdCheck";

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

/** "The Jansen household", from the first person's last name. */
export function householdName(firstPersonName: string): string {
  const parts = firstPersonName.trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2 ? `The ${parts[parts.length - 1]} household` : "Our household";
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
