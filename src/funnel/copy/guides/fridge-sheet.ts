import { GUIDE_PATHS } from "./shared";
import { fridgeSheetMeta } from "./meta";
import type { Guide } from "./types";

/** P4 (S2.4): the fridge emergency sheet, with the blank printable (D2). */
export const fridgeSheet: Guide = {
  ...fridgeSheetMeta,
  intro: [
    "When something goes wrong at home and you are not there, the person who calls for help is often a babysitter, a grandparent, a neighbour or a teenager. They know the child's name. They rarely know the date of birth, the allergy, the dose of the inhaler or the full address with the postcode. A fridge emergency sheet is one page that holds exactly that, where everyone looks first.",
    "This guide covers what goes on it, what to keep off it, a filled-in example, and a blank sheet to print for free.",
  ],
  sections: [
    {
      title: "The 10-second test",
      blocks: [
        {
          kind: "p",
          text: "A good sheet passes one test: someone who has never been in your home can read it aloud to the emergency operator (112, 999 or 911) within 10 seconds of being asked. That decides everything about the layout.",
        },
        {
          kind: "ul",
          items: [
            "The address comes first, large, with the postcode or ZIP code and how to find the door.",
            "The emergency number is printed on the sheet, so nobody has to remember it under stress.",
            "One row per person, with the same order of facts in every row.",
            "Short words. \"Penicillin\" is better than a sentence about a reaction years ago.",
          ],
        },
      ],
    },
    {
      title: "What goes on it, in this order",
      blocks: [
        {
          kind: "ol",
          items: [
            "Home address, with postcode or ZIP code, the floor or flat number, and a landmark if the door is hard to find.",
            "The emergency number for the country, and the non-emergency medical number if there is one.",
            "For each person: full name and date of birth.",
            "Allergies, and what to do: \"EpiPen in the school bag\".",
            "Medication, with dose and time: \"Levothyroxine 75 mcg, every morning\".",
            "Medical conditions a paramedic needs to know: asthma, diabetes, epilepsy, a heart condition.",
            "Blood type, if known. Leave it blank rather than guess.",
            "The GP or family doctor, with phone number.",
            "Two people to call: a parent or partner, and someone nearby with a key.",
            "Where the water stopcock, gas and fuse box are, if a neighbour may need them.",
          ],
        },
        {
          kind: "p",
          text: "Use the words a stranger would use. The child's nickname can go in brackets after the full name.",
        },
      ],
    },
    {
      title: "What to leave off",
      blocks: [
        {
          kind: "p",
          text: "The fridge is the most visible place in the house: visitors, tradespeople and party guests all see it. Keep off anything that would help a stranger more than a paramedic:",
        },
        {
          kind: "ul",
          items: [
            "No PINs, passwords or alarm codes.",
            "No bank, card or national insurance or social security numbers.",
            "No passport numbers. Copies of documents belong in a folder, not on the fridge: see [the documents checklist](/guides/important-documents-checklist).",
            "No information about when the house is empty.",
          ],
        },
      ],
    },
    {
      title: "Filled-in example",
      blocks: [
        {
          kind: "p",
          text: "This is the fridge sheet from a filled-in Red Folder. The household is fictional; the layout is the one we print. Every person gets one row, and the address and emergency number are the largest things on the page.",
        },
        {
          kind: "example",
          pages: [7],
          caption: "The fridge sheet of a filled-in Red Folder: the fridge sheet, printed twice so one copy can go with whoever leaves with the children.",
        },
        {
          kind: "p",
          text: "Print it twice. One copy stays on the fridge; the other goes in the bag if someone has to leave with the children, or to the hospital with them.",
        },
      ],
    },
    {
      title: "Vial of Life, File of Life and Message in a Bottle: how they differ",
      blocks: [
        {
          kind: "p",
          text: "Several community schemes put medical information in or on the fridge. They are run by local services and charities, and if one runs where you live, join it: local paramedics know to look for it. We are not part of any of them.",
        },
        {
          kind: "table",
          caption: "Fridge schemes compared",
          head: ["Scheme", "Where", "How it works"],
          rows: [
            ["Message in a Bottle", "UK, with Lions Clubs and local NHS services", "A form in a bottle kept in the fridge door, with one sticker on the fridge and one inside the front door"],
            ["Vial of Life", "United States, through local programs", "A form in a container in the fridge, with a sticker on the door"],
            ["File of Life", "United States, through local fire departments and other local services", "A red magnetic folder on the outside of the fridge, holding a medical history card"],
          ],
        },
        {
          kind: "p",
          text: "A fridge sheet does the same job in plain view, on a full page with room for a whole household. You can use both: the scheme's form for each adult, and the sheet for the babysitter.",
        },
      ],
    },
    {
      title: "Where to put it, and keeping it current",
      blocks: [
        {
          kind: "ul",
          items: [
            "On the outside of the fridge door, at adult eye height, held by two magnets or in a clear plastic sleeve. Not under a pile of school notes.",
            "Tell the people who look after your home that it is there: the babysitter, the grandparents, the neighbour with the key.",
            "Put the date you filled it in at the bottom. A sheet with last year's dose is worse than none if nobody knows it is old.",
            "Update it when a dose, a doctor or a phone number changes, and check it once a year, for example when the clocks change.",
          ],
        },
        {
          kind: "p",
          text: "If someone in the house has a condition that can turn serious quickly, such as a severe allergy or epilepsy, ask their doctor what the sheet should say about first steps, and write it in their own words.",
        },
      ],
    },
    {
      title: "Print the blank",
      blocks: [
        {
          kind: "printable",
          printable: "fridge-sheet",
          text: "Free, no email asked. One page with every box from the list above, to fill in by hand. A4 for Europe and the UK, US Letter for the US and Canada.",
        },
        {
          kind: "p",
          text: "Fill it in with a pen that won't smudge, and put a date in the corner. Check it when a dose changes, and at least once a year.",
        },
      ],
    },
  ],
  cta: {
    title: "Or fill it in once for the whole household",
    text: "Type your household's details once and print the fridge sheet, an ICE card for each person and the rest of the Red Folder, all filled in. Your answers stay on this device.",
    label: "Fill in my fridge sheet",
  },
};
