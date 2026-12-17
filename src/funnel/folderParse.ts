import {
  BLOOD_TYPES,
  MAX_CATALOG,
  MAX_PEOPLE,
  MAX_PETS,
  MAX_PHOTOS,
  MAX_TEXT,
  NEEDS,
  ROTATIONS,
  emptyPerson,
  type BloodType,
  type CatalogEntry,
  type CatalogPhoto,
  type Contact,
  type Folder,
  type Person,
  type Rotation,
} from "./folder";

/**
 * Rebuilds a Red Folder from untrusted stored data (local storage, a backup
 * file). Kept apart from folder.ts so that only the pages that read a stored
 * folder load it: the landing pages do not (e2e/preview-lazy.spec.ts).
 */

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

const ENTRY_ID = /^[A-Za-z0-9-]{8,64}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const PIXELS = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= 4096 ? v : 0);

function parsePhoto(v: unknown): CatalogPhoto | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const w = PIXELS(r.w);
  const h = PIXELS(r.h);
  if (!w || !h) return null;
  const rotation = ROTATIONS.includes(r.rotation as Rotation) ? (r.rotation as Rotation) : 0;
  return { w, h, rotation };
}

/** Cleans a stored catalog: unknown keys dropped, bad ids skipped, ids unique, at most MAX_PHOTOS photos. */
export function parseCatalog(raw: unknown): CatalogEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  let photos = 0;
  const out: CatalogEntry[] = [];
  for (const v of raw) {
    if (out.length >= MAX_CATALOG) break;
    const r = obj(v);
    const id = typeof r.id === "string" && ENTRY_ID.test(r.id) ? r.id : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    let photo = parsePhoto(r.photo);
    if (photo && ++photos > MAX_PHOTOS) photo = null;
    out.push({ id, title: text(r.title), kept: text(r.kept), expiry: typeof r.expiry === "string" && MONTH.test(r.expiry) ? r.expiry : "", photo });
  }
  return out;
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
    documents: {
      originalsLocation: text(documents.originalsLocation),
      copies: text(documents.copies),
      ...(Array.isArray(documents.catalog) && documents.catalog.length ? { catalog: parseCatalog(documents.catalog) } : {}),
    },
    house: { water: text(house.water), gas: text(house.gas), fuseBox: text(house.fuseBox), notes: text(house.notes) },
    pets: (Array.isArray(r.pets) ? r.pets.slice(0, MAX_PETS) : []).map((v) => ({ name: text(obj(v).name), species: text(obj(v).species) })),
    neighbours: { weCheckOn: pair(neighbours.weCheckOn), checkOnUs: pair(neighbours.checkOnUs) },
  };
}
