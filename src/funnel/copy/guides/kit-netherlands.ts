import { MARKETS } from "@/funnel/markets/registry";
import { GUIDE_PATHS, kitChecklist, waterTable } from "./shared";
import { kitNetherlandsMeta } from "./meta";
import type { Guide } from "./types";

const nl = MARKETS.nl;

/** P1 (S2.2): the Dutch 72-hour kit list in English. URL kept from C14. */
export const kitNetherlands: Guide = {
  ...kitNetherlandsMeta,
  intro: [
    "The Dutch government asks every household to be able to manage on its own for the first 72 hours of an emergency: a long power cut, no mobile network, no tap water, roads that are closed. The campaign is called Denk Vooruit (\"think ahead\") and the kit it asks for is the noodpakket.",
    "This page puts the government's list into English, adds the water for your household in litres, and says plainly what the list does not cover. Every number on it comes from the two official pages linked under Sources at the bottom. Where we add a practical note of our own, we say so.",
  ],
  sections: [
    {
      title: "What the government asks for",
      blocks: [
        {
          kind: "p",
          text: "The advice fits in one sentence: have enough water, food and basic supplies at home to get through 3 days without help, and know what you would take if you had to leave. In a large emergency, help goes first to the people who need it most. Everyone else is asked to look after themselves for those first 72 hours.",
        },
        {
          kind: "p",
          text: "The English version of the campaign lives at [english.denkvooruit.nl](https://english.denkvooruit.nl/prepare-yourself/putting-together-an-emergency-kit). The Government of the Netherlands publishes the same kit list on [government.nl](https://www.government.nl/documents/question-and-answer/the-emergency-kit). Neither asks you to buy a ready-made kit. Most of the list is already somewhere in your home; the work is putting it in one place you can reach in the dark.",
        },
        {
          kind: "p",
          text: "Denk Vooruit also asks you to keep the kit in a waterproof bag or backpack you could carry if you had to leave, and to check it every six months for anything missing or out of date.",
        },
      ],
    },
    {
      title: "Water: 3 litres per person per day",
      blocks: [
        {
          kind: "p",
          text: `The official rule is ${nl.water.officialRule}. For 3 days that is 9 litres for each person in the household. The table below does nothing more than multiply that rule; it is the number to buy or store.`,
        },
        waterTable("nl", "Drinking water for 72 hours, from the 3 litres a day rule"),
        {
          kind: "p",
          text: "Tap water is safe in the Netherlands, so the cheapest store is bottles you fill yourself and change every few months. Sealed bottled water keeps longer. Pets need their own water on top of this.",
        },
      ],
    },
    {
      title: "Food that needs no fridge or cooker",
      blocks: [
        {
          kind: "p",
          text: "The list asks for food that keeps. Think of what you could eat cold, in the dark, without a working fridge or hob, for 3 days. Our practical suggestions, not the government's:",
        },
        {
          kind: "ul",
          items: [
            "Crackers, rice cakes, ontbijtkoek and long-life bread.",
            "Tins you can eat cold: beans, tuna, fruit. Check you have a can opener that is not electric.",
            "Peanut butter, nuts, dried fruit and muesli bars.",
            "Long-life milk or plant drinks in small cartons, so nothing has to be kept cold once opened.",
            "Baby food and formula if you have a baby: the government page names it on its own.",
          ],
        },
        {
          kind: "p",
          text: "Write the date you bought it on each pack, and eat and replace it when you check the kit.",
        },
      ],
    },
    {
      title: "The full checklist",
      blocks: [
        {
          kind: "p",
          text: "This is the government's list as published on government.nl, in its order, put into English. Print this page and tick what you already have.",
        },
        kitChecklist("nl", "The Dutch emergency kit, item by item"),
        {
          kind: "p",
          text: "Add to it what your household needs that no general list can know: glasses, hearing aid batteries, nappies, the charger for a medical device, food and a lead for the dog.",
        },
      ],
    },
    {
      title: "If someone takes daily medication",
      blocks: [
        {
          kind: "p",
          text: "Denk Vooruit asks you to think about medicines as part of your own situation. It does not give a number of days, and neither do we: ask your huisarts or pharmacist how much of a supply is sensible for you.",
        },
        {
          kind: "p",
          text: "What you can do today is write down, on paper, for each person: the name of each medicine, the dose, when it is taken, and the pharmacy that has the prescription. If a phone is flat, a pharmacist or a paramedic can still read a page.",
        },
        {
          kind: "note",
          text: "We give no medical advice. The list above is about writing things down, not about which medicine to take.",
        },
      ],
    },
    {
      title: "Pets",
      blocks: [
        {
          kind: "p",
          text: "Denk Vooruit asks whether you need food and water for your pets or other animals. For 3 days, plan for their food, their water on top of the household's, a lead or carrier, and the vet's phone number on paper.",
        },
        {
          kind: "p",
          text: "If you might have to leave, a carrier you can close matters more than anything else on this list: shelters and other people's homes accept a pet in a carrier far more easily.",
        },
      ],
    },
    {
      title: "What the kit can't hold: your household's details",
      blocks: [
        {
          kind: "p",
          text: "One line of the list is easy to skip: copies of ID documents and a list of important phone numbers. That line is the part no shop can sell you. Which numbers? Which doses? Where does everyone meet if the street is closed? Who outside the area is the contact?",
        },
        {
          kind: "p",
          text: "A kit is half of being ready; the other half is a plan your household has agreed. We wrote [the plan the booklet asks you to write](/guides/netherlands-emergency-plan-expats) as a guide of its own, with the numbers to write down if you are new to the Netherlands. For the papers, see [which documents to copy](/guides/important-documents-checklist); for the card in every wallet and school bag, see [what to write on an ICE card](/guides/ice-card).",
        },
        {
          kind: "example",
          pages: [4],
          caption: "The supply list of a filled-in Red Folder: the supply list for the Jansens, a family of four in Eindhoven, in litres.",
        },
        {
          kind: "p",
          text: "If you would rather fill it in once than build it from scratch, that is what the [Red Folder](/) is: the same list sized for your household, plus the plan, on paper.",
        },
      ],
    },
  ],
  cta: {
    title: "This list, sized for your household",
    text: "Answer eight questions and get the water and supplies for your household in litres, then fill in the plan, contacts and medication in a printable folder sized to your household.",
    label: "Size the list for my household",
  },
};
