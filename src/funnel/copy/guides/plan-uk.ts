import { MARKETS } from "@/funnel/markets/registry";
import { GUIDE_PATHS, waterTable } from "./shared";
import { planUkMeta } from "./meta";
import type { Guide } from "./types";

const uk = MARKETS.uk;

/** P3 (S2.7): a UK household emergency plan, filled in. */
export const planUk: Guide = {
  ...planUkMeta,
  intro: [
    "The UK Government's Be ready for emergencies advice asks every household to keep a written emergency plan with its important documents, and to be ready to manage for 3 days. Most templates you find are blank boxes. This guide shows what a finished plan looks like, using a fictional family in Leeds, so you can see what goes in each box before you fill in your own.",
    "Every rule and number here comes from the government page linked under Sources. The Hughes family, their street and their phone numbers are made up.",
  ],
  sections: [
    {
      title: "What UK guidance asks you to plan",
      blocks: [
        {
          kind: "p",
          text: "[Be ready for emergencies](https://beready.campaign.gov.uk/be-ready-for-emergencies/) (the page that prepare.campaign.gov.uk now leads to) asks for a plan that covers:",
        },
        {
          kind: "ul",
          items: [
            "Escape routes from your home for a fire or a flood, and a meeting point.",
            "A backup plan for anyone in the household who needs extra support.",
            "Neighbours you will check on, and who will check on you.",
            "A paper list of key phone numbers and medication, because a phone may not work.",
            "Copies of important documents, kept with the plan.",
          ],
        },
        {
          kind: "p",
          text: "It frames this as being ready for 3 days, so that support can reach the people who need it most first. The rest of this guide takes each of those lines and shows it filled in.",
        },
      ],
    },
    {
      title: "The filled-in example: the Hughes household",
      blocks: [
        {
          kind: "p",
          text: "Tom and Priya Hughes live in Headingley, Leeds, with their children Isla and Alfie and a dog called Biscuit. Isla has a peanut allergy and carries an EpiPen. Tom and Priya each take one daily medicine. These are the first three pages of their plan:",
        },
        {
          kind: "example",
          pages: [1, 2, 3],
          caption: "Pages 1 to 3 of the Hughes family's Red Folder: household and medical details, contacts, and the stay-at-home and leave-home plans.",
        },
        {
          kind: "p",
          text: "Notice what makes it usable by someone else. Every medicine has a dose and a time. Every contact has a relation (\"neighbour at no. 29, has a spare key\"), not just a name. The meeting points are places a stranger could find.",
        },
      ],
    },
    {
      title: "Contacts that work without your phone",
      blocks: [
        {
          kind: "p",
          text: "Write these on paper. The national numbers are the same for every household; the rest only you can fill in.",
        },
        {
          kind: "table",
          caption: "Numbers for a UK household",
          head: ["Who", "Number", "The Hughes example"],
          rows: [
            ["Emergency", "999 or 112", "Fire, ambulance, police"],
            ["NHS, non-emergency", "111", "Urgent medical help that is not life-threatening"],
            ["Police, non-emergency", "101", "Reporting something that is not urgent"],
            ["Power cut", "105", "England, Scotland and Wales; 03457 643643 in Northern Ireland"],
            ["Gas emergency", "0800 111 999", "A smell of gas"],
            ["Neighbour", "Write it in", "Janet Clarke, no. 29, has a spare key"],
            ["GP surgery", "Write it in", "Headingley Medical Practice"],
            ["Out-of-area contact", "Write it in", "Tom's mum in Shrewsbury"],
          ],
        },
        {
          kind: "p",
          text: "The out-of-area contact is the person everyone in the family calls or texts to say they are safe. Choose someone outside your town, so a local flood or power cut doesn't reach them too.",
        },
      ],
    },
    {
      title: "Medication and powered medical equipment",
      blocks: [
        {
          kind: "p",
          text: "Be ready for emergencies asks you to keep essential medication in your kit, and reminds you that repeat prescriptions can be requested up to 5 working days ahead. On paper, write for each person: the medicine, the dose, when it is taken, any allergy, and the GP surgery.",
        },
        {
          kind: "p",
          text: "If anyone at home relies on powered medical equipment, has a long-term condition, is disabled, is pregnant or is over state pension age, or if you have children under 5, look at the Priority Services Register. It is free. Registering tells your electricity, gas and water companies that your household needs extra support when the supply is cut. Check eligibility at [thepsr.co.uk](https://www.thepsr.co.uk/); in Northern Ireland the equivalent is the Customer Care Register.",
        },
        {
          kind: "note",
          text: "We give no medical advice: how much medication to keep is a question for your GP or pharmacist.",
        },
      ],
    },
    {
      title: "If the power is out for 3 days",
      blocks: [
        {
          kind: "p",
          text: `Plan for ${uk.water.officialRule}, plus extra for cooking and washing. For your household:`,
        },
        waterTable("uk", "Drinking water for 3 days, from the 3 litres a day rule"),
        {
          kind: "checklist",
          caption: "Power cut checklist",
          items: [
            "Report it: 105 (or 03457 643643 in Northern Ireland).",
            "A torch and spare batteries where you can find them in the dark.",
            "A battery or wind-up FM radio, for news when the internet is down.",
            "A charged power bank, and keep phones on low power.",
            "Cash in mixed notes and coins: card machines may not work.",
            "Blankets, sleeping bags and warm clothing.",
            "Food that needs no cooking, and a manual tin opener.",
            "Check on the neighbours you agreed to check on.",
          ],
        },
      ],
    },
    {
      title: "Grab bag documents",
      blocks: [
        {
          kind: "p",
          text: "The guidance asks you to pack a spare bag with essentials in case you have to leave quickly, and to keep printed copies of important documents, such as passports, birth certificates and insurance policies, with your household plan.",
        },
        {
          kind: "p",
          text: "Copies go in the grab bag; originals stay in one known place, such as a fire-resistant box. The Hugheses keep theirs in the loft hatch cupboard and wrote that down on page 5. For the full list, see [which documents to copy](/guides/important-documents-checklist).",
        },
      ],
    },
    {
      title: "How this compares to your council's template",
      blocks: [
        {
          kind: "p",
          text: "Many councils and local resilience forums publish a free household emergency plan template. They are good, and if you will sit down and fill one in, use it. Where they stop is at blank boxes: they don't size the water for your household, they don't print a fridge sheet for the babysitter or a card for a school bag, and they are usually a Word or PDF form you fill in by hand.",
        },
        {
          kind: "p",
          text: "The [Red Folder for the UK](/uk) is the same plan, filled in once on screen: it works out the supplies in litres and prints a folder sized to your household, including [a fridge sheet](/guides/fridge-emergency-sheet) and [an ICE card for each person](/guides/ice-card). Building and previewing it is free; you pay only to download.",
        },
      ],
    },
  ],
  cta: {
    title: "Your household's plan, filled in once",
    text: "Answer eight questions, then fill in contacts, medication and meeting points. You get a folder on A4, sized to your household, with your water and supplies worked out in litres.",
    label: "Start my household's plan",
  },
};
