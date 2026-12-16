/**
 * Dutch for the parts of the Red Folder that someone else reads: the front-door
 * notice, the fridge sheet's responder table and the ICE cards (Red Folder v2,
 * P2 "Língua"). Printed only when `market.id === "nl"`, Dutch first and larger,
 * English second. The rest of the folder stays in English.
 *
 * Every string is taken word for word from the spec's table; none is made up
 * here. A native speaker reviewed all ten and the owner approved them as they
 * are on 2026-12-16 (`nativeReviewedOn`). A new or changed string goes back
 * to `needsNativeReview: true` until it has been reviewed again.
 */
export interface BilingualString {
  /** Dutch, printed first and larger. */
  readonly nl: string;
  /** English, printed second and smaller. */
  readonly en: string;
  readonly needsNativeReview: boolean;
  /** When a native speaker approved it, ISO date; absent while it waits. */
  readonly nativeReviewedOn?: string;
}

/** The date of the native review of the ten strings marked reviewed below. */
export const NATIVE_REVIEW_DATE = "2026-12-16";

const s = (nl: string, en: string): BilingualString => ({ nl, en, needsNativeReview: false, nativeReviewedOn: NATIVE_REVIEW_DATE });
/** A string added after the native review: printed, but waiting for a native speaker. */
const pending = (nl: string, en: string): BilingualString => ({ nl, en, needsNativeReview: true });

export const NL = {
  // Front-door notice.
  doorTitle: s("GEËVACUEERD", "EVACUATED"),
  doorPeopleOut: s("Iedereen is het huis uit", "All people out"),
  doorPetsOut: s("Alle huisdieren zijn mee", "All pets out"),
  doorLeftSafely: s("Wij zijn veilig vertrokken. U hoeft het huis niet te doorzoeken.", "We left safely. Please do not search the house for us."),
  // User feedback 2026-12-16 (owner's wording): the contact gets its own field.
  doorEmergencyContact: pending("NOODCONTACT / TELEFOON", "Emergency contact / Phone"),
  doorReachUs: pending("Bereikbaar op", "Reach us"),
  // Fridge sheet.
  fridgeHeader: s("VOOR HULPVERLENERS", "FOR RESPONDERS"),
  // Fridge sheet and ICE card columns.
  colName: s("Naam", "Name"),
  colDateOfBirth: s("Geboortedatum", "Date of birth"),
  colAllergies: s("Allergieën", "Allergies"),
  colMedication: s("Medicatie en dosering", "Medication & dose"),
  // ICE card.
  iceContact: s("Contactpersoon bij nood", "Call first"),
} as const satisfies Record<string, BilingualString>;

export type NlKey = keyof typeof NL;

/** Every Dutch string, for tests and for the native review. */
export const NL_STRINGS: readonly BilingualString[] = Object.values(NL);
