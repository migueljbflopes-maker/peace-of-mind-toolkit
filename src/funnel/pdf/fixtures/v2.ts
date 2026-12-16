import { emptyFolder, emptyNeighbours, type Folder } from "../../folder";
import type { HouseholdCheck } from "../../householdCheck";

/**
 * The four test households of the Red Folder v2 spec (acceptance section),
 * used by src/funnel/pdf/fixturesV2.test.ts and scripts/render-fixtures.mjs.
 * Every name, number and place is made up. Phone numbers use 06 1234 5xxx,
 * the same fiction range as the Jansen family.
 *
 *   A  2 adults, apartment, no gas, no car, no pets, no names
 *   B  2 adults and 2 children (one under 2), house, gas, car, 1 dog, with names
 *   C  1 adult with reduced mobility, apartment, gas, 1 cat
 *   D  5 adults, house, every optional field filled in
 *
 * The country is set per market by `fixtureInput` in the test helpers.
 */
export interface V2Fixture {
  id: "A" | "B" | "C" | "D";
  check: HouseholdCheck;
  folder: Folder;
}

const A: V2Fixture = {
  id: "A",
  check: { country: "NL", adults: 2, children: 0, pets: ["none"], medication: false, home: "apartment", hasGas: false, hasCar: false },
  folder: emptyFolder(2),
};

const B: V2Fixture = {
  id: "B",
  check: { country: "NL", adults: 2, children: 2, pets: ["dog"], medication: true, home: "house", hasGas: true, hasCar: true },
  folder: {
    ...emptyFolder(4),
    homeAddress: "Kastanjelaan 7, 3581 AB Utrecht",
    people: [
      { name: "Lotte de Wit", dateOfBirth: "1990-03-14", allergies: "None known", medication: "None", bloodType: "O+", needs: [] },
      { name: "Joris de Wit", dateOfBirth: "1988-11-02", allergies: "Bee stings", medication: "Salbutamol inhaler, 2 puffs as needed", bloodType: "", needs: [] },
      { name: "Fenna de Wit", dateOfBirth: "2019-07-09", allergies: "None known", medication: "None", bloodType: "", needs: [] },
      { name: "Bram de Wit", dateOfBirth: "2025-08-01", allergies: "Cow's milk protein", medication: "None", bloodType: "", needs: [] },
    ],
    outOfAreaContact: { name: "Anke Mulder", phone: "06 1234 5611", relation: "Sister, lives in Leeuwarden" },
    plans: {
      stay: { meetingPoint: "Home. If the street is closed: the playground on the Parkweg", notes: "" },
      leave: { meetingPoint: "Car park of the Jaarbeurs, P3", destination: "Anke, Tuinstraat 3, Leeuwarden", notes: "" },
    },
    pets: [{ name: "Moos", species: "Dog" }],
  },
};

const C: V2Fixture = {
  id: "C",
  check: { country: "NL", adults: 1, children: 0, pets: ["cat"], medication: true, home: "apartment", hasGas: true, hasCar: false },
  folder: {
    ...emptyFolder(1),
    people: [{ name: "Ruth Meijer", dateOfBirth: "1949-02-20", allergies: "Penicillin", medication: "Apixaban 5 mg, morning and evening", bloodType: "A-", needs: ["mobility"] }],
    outOfAreaContact: { name: "Peter Meijer", phone: "06 1234 5621", relation: "Son, lives in Maastricht" },
    pets: [{ name: "Pluis", species: "Cat" }],
  },
};

const D: V2Fixture = {
  id: "D",
  check: { country: "NL", adults: 5, children: 0, pets: ["none"], medication: true, home: "house", hasGas: true, hasCar: true },
  folder: {
    homeAddress: "Molenweg 112, 6541 CD Nijmegen",
    postcode: "",
    people: [
      { name: "Henk Vos", dateOfBirth: "1958-05-30", allergies: "Iodine contrast", medication: "Metformin 500 mg, twice a day with meals", bloodType: "B+", needs: [] },
      { name: "Marga Vos", dateOfBirth: "1960-12-01", allergies: "None known", medication: "Levothyroxine 50 mcg, every morning", bloodType: "O-", needs: [] },
      { name: "Sven Vos", dateOfBirth: "1992-04-18", allergies: "Peanuts", medication: "EpiPen 0.3 mg if needed", bloodType: "B+", needs: [] },
      { name: "Nina Vos", dateOfBirth: "1995-09-07", allergies: "None known", medication: "None", bloodType: "O+", needs: [] },
      { name: "Oma Gerda Vos", dateOfBirth: "1936-01-15", allergies: "Sulfa drugs", medication: "Furosemide 40 mg morning; Warfarin, dose per INR card", bloodType: "A+", needs: ["mobility", "hearing"] },
    ],
    localContacts: [
      { name: "Kees Smit", phone: "06 1234 5631", relation: "Neighbour, has a spare key" },
      { name: "Dr. Hendriks", phone: "024 123 4567", relation: "GP (family doctor)" },
      { name: "Apotheek Molenweg", phone: "024 123 4568", relation: "Pharmacy" },
    ],
    outOfAreaContact: { name: "Ilse Vos", phone: "+31 6 1234 5632", relation: "Daughter, lives in Rotterdam" },
    plans: {
      stay: { meetingPoint: "Home. If we cannot get in: the church on the Molenplein", notes: "Sven helps Oma Gerda down the stairs. Supplies in the cellar." },
      leave: {
        meetingPoint: "Car park of the sports park De Biezen",
        destination: "Ilse, Zwaanstraat 20, Rotterdam",
        notes: "Take the grab bag from the hall, Oma's medication box and this folder.",
      },
    },
    documents: {
      originalsLocation: "Fireproof box, bottom drawer of the desk in the study",
      copies: "Passports, health insurance cards, Oma's medication list and INR card",
    },
    house: {
      water: "Cellar, behind the washing machine. Turn clockwise",
      gas: "Next to the meter in the hall cupboard. Lever across the pipe = closed",
      fuseBox: "Meter cupboard by the front door. Main switch top left",
      notes: "Spare key with Kees at number 110",
    },
    pets: [],
    neighbours: {
      weCheckOn: [
        { name: "Mevrouw Bos", phone: "06 1234 5633", relation: "" },
        { name: "Familie Peters", phone: "06 1234 5634", relation: "" },
      ],
      checkOnUs: [
        { name: "Kees Smit", phone: "06 1234 5631", relation: "" },
        { name: "Anouk Smit", phone: "06 1234 5635", relation: "" },
      ],
    },
  },
};

export const V2_FIXTURES: readonly V2Fixture[] = [A, B, C, D];
