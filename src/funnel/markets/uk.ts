import { MARKET_PRICES } from "@/config/pricing";
import type { Market } from "./types";

/**
 * The United Kingdom, at "/uk". Water and kit items from the UK
 * Government's "Be ready for emergencies" (prepare.campaign.gov.uk now
 * redirects there), checked 2026-12-15: "3 litres per person per day for
 * drinking", bottled water for 3 days.
 */
export const uk: Market = {
  id: "uk",
  name: "the United Kingdom",
  shortName: "United Kingdom",
  landingPath: "/uk",
  defaultCountry: "GB",
  price: MARKET_PRICES.uk,
  emergencyNumber: "999",
  alertSystem: "Emergency Alerts",
  officialNumbers: [
    { label: "Emergency", number: "999 / 112" },
    { label: "Police, non-emergency", number: "101" },
    { label: "NHS, non-emergency", number: "111" },
    { label: "Power cut", number: "105" },
    { label: "Gas emergency", number: "0800 111 999" },
  ],
  ventilation: "extractor fans and ventilation",
  pdfFormat: "a4",
  water: {
    unit: "L",
    unitName: ["litre", "litres"],
    perPersonPerDay: 3,
    officialRule: "3 litres of drinking water per person per day",
  },
  sources: [
    {
      label: "UK Government: Be ready for emergencies",
      href: "https://beready.campaign.gov.uk/be-ready-for-emergencies/",
    },
  ],
  kitItems: [
    { id: "hygiene", item: "Hand sanitiser, wet wipes and bathroom products" },
    { id: "light", item: "A torch and spare batteries" },
    { id: "blankets", item: "Blankets, sleeping bags and warm clothing" },
    { id: "radio", item: "An FM radio, battery or wind-up" },
    { id: "power-bank", item: "A charged power bank" },
    { id: "cash", item: "Cash (coins and notes) and cards" },
    { id: "papers", item: "Copies of IDs and important documents" },
    { id: "numbers", item: "Important phone numbers and information" },
    { id: "first-aid", item: "A first aid kit" },
  ],
  spelling: "uk",
  prioritySupport: {
    title: "Priority Services Register",
    text:
      "Free. Sign up with your electricity, gas and water companies if someone here is pregnant, has young " +
      "children, is over state pension age, is disabled, has a long-term condition or relies on powered medical " +
      "equipment: they get extra support when the supply is cut. In Northern Ireland: the Customer Care Register.",
    source: { label: "UK Government: Be ready for emergencies", href: "https://beready.campaign.gov.uk/be-ready-for-emergencies/" },
  },
  landing: {
    eyebrow: "Be Ready tells you what to prepare. This is the part you fill in.",
    h1: "Your household's emergency plan, on paper, in 10 minutes.",
    sub:
      "Answer a few questions. Get a printable pack: your Red Folder with contacts, medication, meeting points and a 72-hour supply list in litres, plus a fridge sheet, an ICE wallet card for each person and an EVACUATED door sign. Works offline. Your answers stay on this device.",
    subShort: "Printable: contacts, medication, meeting points and a 72-hour list in litres. Works offline.",
    proof:
      "Built on the UK Government's Be Ready guidance (beready.campaign.gov.uk): 3 litres of drinking water per person per day.",
    problemTitle: "The government says be ready for emergencies. It doesn't write down your family's details.",
    problemBullets: [
      "When the power or mobile network is down, your contacts live in a phone that's gone flat.",
      "In a hurry, nobody remembers which medication, which dose, or where the passports are.",
      "Official guidance gives you a list. It doesn't fill it in for your household.",
    ],
    sameAs: "the Be Ready guidance",
    guidanceShort: "Be Ready",
    household: "household",
  },
};
