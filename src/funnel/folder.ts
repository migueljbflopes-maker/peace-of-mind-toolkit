/**
 * The Red Folder builder's data (docs/BOARD_DECISIONS.md 3.3). Everything
 * here is typed by the visitor and stays in this browser
 * (src/funnel/folderStorage.ts). No field of it is ever sent to a server.
 */

export const MAX_TEXT = 500;
export const MAX_PEOPLE = 12;

export const BLOOD_TYPES = ["", "O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

/** Red Folder v2: what responders should know. Optional; none selected = no special needs. */
export const NEEDS = ["mobility", "hearing", "vision"] as const;
export type Need = (typeof NEEDS)[number];

export interface Person {
  name: string;
  dateOfBirth: string; // yyyy-mm-dd, or ""
  allergies: string;
  medication: string; // names and doses, free text
  bloodType: BloodType;
  /** Red Folder v2, optional: mobility, hearing or vision support. */
  needs: Need[];
}

export interface Contact {
  name: string;
  phone: string;
  relation: string;
}

export interface Plans {
  stay: { meetingPoint: string; notes: string };
  leave: { meetingPoint: string; destination: string; notes: string };
}

export interface Documents {
  originalsLocation: string;
  copies: string;
  /**
   * Optional document catalog (2026-12-17): text only. A photo's bytes are
   * never here; they live in this browser's IndexedDB (photoStore.ts), keyed
   * by the entry's id. Absent on folders that never used it.
   */
  catalog?: CatalogEntry[];
}

export const MAX_CATALOG = 20;
/** Entries with a photo, per folder: the PDF appendix prints two per page. */
export const MAX_PHOTOS = 8;
export const ROTATIONS = [0, 90, 180, 270] as const;
export type Rotation = (typeof ROTATIONS)[number];

/** The size of the stored, resized photo (px) and the quarter turns to print it with. */
export interface CatalogPhoto {
  w: number;
  h: number;
  rotation: Rotation;
}

export interface CatalogEntry {
  /** Made on this device; names the photo in IndexedDB. */
  id: string;
  title: string;
  /** Where the original is kept. */
  kept: string;
  /** "YYYY-MM", or "". */
  expiry: string;
  photo: CatalogPhoto | null;
}

/** The catalog of a folder, empty when it has none. */
export const catalogOf = (folder: Pick<Folder, "documents">): CatalogEntry[] => folder.documents.catalog ?? [];

/** Entries that have a photo attached. */
export const withPhoto = (folder: Pick<Folder, "documents">): CatalogEntry[] => catalogOf(folder).filter((e) => e.photo);

export function emptyCatalogEntry(id: string): CatalogEntry {
  return { id, title: "", kept: "", expiry: "", photo: null };
}

export interface House {
  water: string;
  gas: string;
  fuseBox: string;
  notes: string;
}

/** Red Folder v2, optional: a pet's name, and its species as the household check named it. */
export interface PetEntry {
  name: string;
  species: string;
}

/** Red Folder v2, optional: two people we check on, two who check on us. */
export interface Neighbours {
  weCheckOn: [Contact, Contact];
  checkOnUs: [Contact, Contact];
}

export const MAX_PETS = 6;

const SPECIES_WORD: Record<string, string> = { dog: "Dog", cat: "Cat", other: "" };

/**
 * The household's animals, one entry each: the ones typed on /folder, or one
 * unnamed entry per species ticked on /start. The builder and every page of
 * the PDF read the animals from here, so a name typed once shows everywhere.
 */
export function petEntries(folder: Pick<Folder, "pets">, check: { pets: readonly string[] }): PetEntry[] {
  if (folder.pets.length) return folder.pets.map((p) => ({ name: p.name.trim(), species: p.species.trim() }));
  return check.pets.filter((p) => p !== "none").map((p) => ({ name: "", species: SPECIES_WORD[p] ?? "" }));
}

/** "Bram (Dog)", "Bram", "Dog", or "" for an entry with neither. */
export function petLabel(p: PetEntry): string {
  if (p.name && p.species) return `${p.name} (${p.species})`;
  return p.name || p.species;
}

export interface Folder {
  /** Optional (C9b). Printed on page 1 for whoever calls the emergency number. */
  homeAddress: string;
  /** Red Folder v2 (V2-3), optional, Netherlands only: 4 digits, looked up on the device for the safety region. */
  postcode: string;
  people: Person[];
  localContacts: [Contact, Contact, Contact];
  outOfAreaContact: Contact;
  plans: Plans;
  documents: Documents;
  house: House;
  /** Red Folder v2, optional. */
  pets: PetEntry[];
  /** Red Folder v2, optional. */
  neighbours: Neighbours;
}

export const emptyPerson = (): Person => ({ name: "", dateOfBirth: "", allergies: "", medication: "", bloodType: "", needs: [] });
export const emptyContact = (): Contact => ({ name: "", phone: "", relation: "" });
export const emptyNeighbours = (): Neighbours => ({ weCheckOn: [emptyContact(), emptyContact()], checkOnUs: [emptyContact(), emptyContact()] });

export function emptyFolder(people = 1): Folder {
  const count = Math.min(Math.max(people, 1), MAX_PEOPLE);
  return {
    homeAddress: "",
    postcode: "",
    people: Array.from({ length: count }, emptyPerson),
    localContacts: [emptyContact(), emptyContact(), emptyContact()],
    outOfAreaContact: emptyContact(),
    plans: { stay: { meetingPoint: "", notes: "" }, leave: { meetingPoint: "", destination: "", notes: "" } },
    documents: { originalsLocation: "", copies: "" },
    house: { water: "", gas: "", fuseBox: "", notes: "" },
    pets: [],
    neighbours: emptyNeighbours(),
  };
}

export const SECTIONS = [
  { id: "people", title: "People" },
  { id: "contacts", title: "Contacts" },
  { id: "plans", title: "Plan A and Plan B" },
  { id: "documents", title: "Documents" },
  { id: "house", title: "House" },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

// Parsing stored data lives in folderParse.ts, so the landing (which only
// needs SECTIONS) never carries the parser in its initial script.
