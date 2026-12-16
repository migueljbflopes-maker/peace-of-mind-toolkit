import { emptyNeighbours, type Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";

/**
 * The fictional Smith family, for the US Letter version of the PDF and its
 * mockup. Names and places are made up; phone numbers use 555-01xx, the
 * range reserved for fiction in North America.
 */
export const SMITH_CHECK: HouseholdCheck = {
  country: "US",
  adults: 2,
  children: 1,
  pets: ["cat"],
  medication: true,
  home: "house",
  hasGas: true,
  hasCar: true,
};

export const SMITH_FOLDER: Folder = {
  homeAddress: "1847 Maple Avenue, Columbus, OH 43215",
  postcode: "",
  people: [
    { name: "Michael Smith", dateOfBirth: "1981-07-19", allergies: "None known", medication: "Lisinopril 10 mg, once a day", bloodType: "O-", needs: [] },
    { name: "Laura Smith", dateOfBirth: "1983-02-08", allergies: "Bee stings (EpiPen in her bag)", medication: "EpiPen 0.3 mg if stung", bloodType: "A+", needs: [] },
    { name: "Emma Smith", dateOfBirth: "2014-11-02", allergies: "None", medication: "Albuterol inhaler for asthma, 2 puffs as needed", bloodType: "A+", needs: [] },
  ],
  localContacts: [
    { name: "Dave Miller", phone: "(614) 555-0117", relation: "Neighbor, has a spare key" },
    { name: "Dr. Patel", phone: "(614) 555-0130", relation: "Family doctor" },
    { name: "Lincoln Elementary", phone: "(614) 555-0162", relation: "Emma's school" },
  ],
  outOfAreaContact: { name: "Susan Smith", phone: "(317) 555-0148", relation: "Sister, lives in Indianapolis" },
  plans: {
    stay: { meetingPoint: "Home. If we can't get in: Dave Miller's porch, no. 1851", notes: "Basement corner by the furnace for tornado warnings. Supplies on the basement shelf." },
    leave: {
      meetingPoint: "Parking lot of the public library on Main Street",
      destination: "Susan's house, Indianapolis",
      notes: "Take the go-bag from the coat closet, the cat carrier, Emma's inhaler and this folder.",
    },
  },
  documents: {
    originalsLocation: "Fireproof safe in the bedroom closet",
    copies: "Passports, insurance cards, the house deed, prescriptions",
  },
  house: {
    water: "Basement, front wall, by the water meter. Turn the wheel clockwise",
    gas: "Outside, left of the garage, at the meter. Wrench is hanging next to it",
    fuseBox: "Garage, right wall. Main breaker at the top",
    notes: "Cat Milo: food in the pantry, vet (614) 555-0175. Sump pump needs power in heavy rain",
  },
  pets: [],
  neighbours: emptyNeighbours(),
};
