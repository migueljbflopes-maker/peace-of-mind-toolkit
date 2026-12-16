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

// ---- parsing untrusted stored data -------------------------------------

const text = (v: unknown): string => (typeof v === "string" ? v.slice(0, MAX_TEXT) : "");
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const date = (v: unknown): string => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

function parsePerson(v: unknown): Person {
  const r = obj(v);
  const blood = BLOOD_TYPES.includes(r.bloodType as BloodType) ? (r.bloodType as BloodType) : "";
  return {
    name: text(r.name),
    dateOfBirth: date(r.dateOfBirth),
    allergies: text(r.allergies),
    medication: text(r.medication),
    bloodType: blood,
    needs: Array.isArray(r.needs) ? NEEDS.filter((n) => (r.needs as unknown[]).includes(n)) : [],
  };
}

function parseContact(v: unknown): Contact {
  const r = obj(v);
  return { name: text(r.name), phone: text(r.phone), relation: text(r.relation) };
}

/** Rebuilds a folder from stored data; unknown keys are dropped, bad values emptied. */
export function parseFolder(raw: unknown): Folder | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const people = Array.isArray(r.people) ? r.people.slice(0, MAX_PEOPLE).map(parsePerson) : [];
  const local = Array.isArray(r.localContacts) ? r.localContacts : [];
  const plans = obj(r.plans);
  const stay = obj(plans.stay);
  const leave = obj(plans.leave);
  const documents = obj(r.documents);
  const house = obj(r.house);
  const neighbours = obj(r.neighbours);
  const pair = (v: unknown): [Contact, Contact] => {
    const a = Array.isArray(v) ? v : [];
    return [parseContact(a[0]), parseContact(a[1])];
  };
  return {
    homeAddress: text(r.homeAddress),
    postcode: /^\d{4}$/.test(text(r.postcode)) ? text(r.postcode) : "",
    people: people.length ? people : [emptyPerson()],
    localContacts: [parseContact(local[0]), parseContact(local[1]), parseContact(local[2])],
    outOfAreaContact: parseContact(r.outOfAreaContact),
    plans: {
      stay: { meetingPoint: text(stay.meetingPoint), notes: text(stay.notes) },
      leave: { meetingPoint: text(leave.meetingPoint), destination: text(leave.destination), notes: text(leave.notes) },
    },
    documents: { originalsLocation: text(documents.originalsLocation), copies: text(documents.copies) },
    house: { water: text(house.water), gas: text(house.gas), fuseBox: text(house.fuseBox), notes: text(house.notes) },
    pets: (Array.isArray(r.pets) ? r.pets.slice(0, MAX_PETS) : []).map((v) => ({ name: text(obj(v).name), species: text(obj(v).species) })),
    neighbours: { weCheckOn: pair(neighbours.weCheckOn), checkOnUs: pair(neighbours.checkOnUs) },
  };
}
