import { emptyNeighbours, type Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";

/**
 * The fictional Hughes family, for the UK version of the PDF and its mockup
 * (C13). Names and the street are made up; phone numbers use the ranges
 * Ofcom reserves for drama (07700 900xxx mobiles, 0113 496 0xxx Leeds).
 */
export const HUGHES_CHECK: HouseholdCheck = {
  country: "GB",
  adults: 2,
  children: 2,
  pets: ["dog"],
  medication: true,
  home: "house",
  hasGas: true,
  hasCar: true,
};

export const HUGHES_FOLDER: Folder = {
  homeAddress: "27 Ashworth Grove, Headingley, Leeds LS6 3QT",
  postcode: "",
  people: [
    { name: "Tom Hughes", dateOfBirth: "1984-03-11", allergies: "Penicillin", medication: "Sertraline 50 mg, once a day", bloodType: "B+", needs: [] },
    { name: "Priya Hughes", dateOfBirth: "1986-09-24", allergies: "None known", medication: "Levothyroxine 75 mcg, before breakfast", bloodType: "O+", needs: [] },
    { name: "Isla Hughes", dateOfBirth: "2015-05-30", allergies: "Peanuts (EpiPen in her school bag)", medication: "EpiPen Junior 0.15 mg if exposed", bloodType: "O+", needs: [] },
    { name: "Alfie Hughes", dateOfBirth: "2019-12-04", allergies: "None", medication: "None", bloodType: "B+", needs: [] },
  ],
  localContacts: [
    { name: "Janet Clarke", phone: "07700 900241", relation: "Neighbour at no. 29, has a spare key" },
    { name: "Headingley Medical Practice", phone: "0113 496 0712", relation: "GP surgery" },
    { name: "Kirkstall Primary School", phone: "0113 496 0388", relation: "Isla's school" },
  ],
  outOfAreaContact: { name: "Margaret Hughes", phone: "07700 900517", relation: "Tom's mum, lives in Shrewsbury" },
  plans: {
    stay: { meetingPoint: "Home. If we can't get in: Janet's kitchen, no. 29", notes: "Torches and the wind-up radio in the under-stairs cupboard. Supplies on the top shelf there." },
    leave: {
      meetingPoint: "Car park of Headingley library, North Lane",
      destination: "Margaret's house, Shrewsbury",
      notes: "Take the grab bag from the hall cupboard, the dog lead and food, Isla's EpiPen and this folder.",
    },
  },
  documents: {
    originalsLocation: "Fire-resistant box in the loft hatch cupboard",
    copies: "Passports, birth certificates, the mortgage statement, repeat prescriptions",
  },
  house: {
    water: "Under the kitchen sink. Turn the stopcock clockwise",
    gas: "Meter box outside, left of the front door. Turn the lever a quarter turn",
    fuseBox: "Consumer unit in the under-stairs cupboard. Main switch on the left",
    notes: "Dog Biscuit: food in the utility room, vet 0113 496 0855. Boiler reset button under the front panel",
  },
  pets: [],
  neighbours: emptyNeighbours(),
};
