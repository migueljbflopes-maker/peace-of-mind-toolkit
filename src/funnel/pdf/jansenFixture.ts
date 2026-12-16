import type { Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";

/**
 * The fictional Jansen family (docs/BOARD_DECISIONS.md section 2: the PDF
 * mockup uses fictional data). Names, numbers and places are made up; the
 * phone numbers use the Dutch range reserved for fiction-like examples
 * (06 1234 5xxx is not assigned to a real person here).
 */
export const JANSEN_CHECK: HouseholdCheck = {
  country: "NL",
  adults: 2,
  children: 2,
  pets: ["dog"],
  medication: true,
  home: "house",
  hasGas: true,
  hasCar: true,
};

export const JANSEN_FOLDER: Folder = {
  homeAddress: "Lindengracht 42, 1015 KK Amsterdam",
  postcode: "",
  people: [
    { name: "Eva Jansen", dateOfBirth: "1986-04-12", allergies: "Penicillin", medication: "Levothyroxine 75 mcg, one tablet every morning", bloodType: "A+", needs: [] },
    { name: "Mark Jansen", dateOfBirth: "1984-09-03", allergies: "None known", medication: "None", bloodType: "O+", needs: [] },
    { name: "Sanne Jansen", dateOfBirth: "2015-06-21", allergies: "Peanuts (carries an EpiPen in her school bag)", medication: "EpiPen Jr 0.15 mg if needed", bloodType: "A+", needs: [] },
    { name: "Daan Jansen", dateOfBirth: "2019-01-30", allergies: "None known", medication: "None", bloodType: "B+", needs: [] },
  ],
  localContacts: [
    { name: "Ingrid de Vries", phone: "06 1234 5601", relation: "Neighbour, has a spare key" },
    { name: "Opa Kees Jansen", phone: "06 1234 5602", relation: "Grandfather" },
    { name: "Dr. Bakker", phone: "040 123 4567", relation: "GP (family doctor)" },
  ],
  outOfAreaContact: { name: "Tante Marloes Visser", phone: "+31 6 1234 5603", relation: "Aunt, lives in Groningen" },
  plans: {
    stay: { meetingPoint: "Home. If the street is closed: the library on the Markt", notes: "Mark checks on Ingrid next door. Supplies are in the garage, top shelf." },
    leave: {
      meetingPoint: "Car park of sports centre De Tongelreep",
      destination: "Opa Kees, Kerkstraat 8, Zwolle",
      notes: "Take the grab bag from the hall cupboard, the dog's lead and food, and this folder.",
    },
  },
  documents: {
    originalsLocation: "Grey fireproof box, top shelf of the bedroom wardrobe",
    copies: "Passports, health insurance cards, home insurance policy, Eva's prescription",
  },
  house: {
    water: "Under the stairs, blue tap. Turn clockwise",
    gas: "Next to the meter in the hall cupboard. Lever across the pipe = closed",
    fuseBox: "Meter cupboard by the front door. Main switch on the left",
    notes: "Spare key with Ingrid at number 12. Dog Bram: food in the garage, vet 040 765 4321",
  },
  pets: [{ name: "Bram", species: "Dog" }],
  neighbours: {
    weCheckOn: [{ name: "Ingrid de Vries", phone: "06 1234 5601", relation: "" }, { name: "", phone: "", relation: "" }],
    checkOnUs: [{ name: "Ingrid de Vries", phone: "06 1234 5601", relation: "" }, { name: "", phone: "", relation: "" }],
  },
};
