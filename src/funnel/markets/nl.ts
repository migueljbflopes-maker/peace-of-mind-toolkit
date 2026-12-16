import { MARKET_PRICES } from "@/config/pricing";
import type { Market } from "./types";

/**
 * The Netherlands, at "/". Water and kit items from the Government of the
 * Netherlands ("What does the emergency kit contain?") and Denk Vooruit.
 */
export const nl: Market = {
  id: "nl",
  name: "the Netherlands",
  shortName: "Netherlands",
  landingPath: "/",
  defaultCountry: "NL",
  price: MARKET_PRICES.nl,
  emergencyNumber: "112",
  alertSystem: "NL-Alert",
  officialNumbers: [
    { label: "Emergency", number: "112" },
    { label: "Police, non-emergency", number: "0900-8844" },
    { label: "Gas or power outage", number: "0800-9009" },
    { label: "Regional disaster radio", number: null, unit: "MHz" },
  ],
  ventilation: "mechanical ventilation (WTW)",
  pdfFormat: "a4",
  water: {
    unit: "L",
    unitName: ["litre", "litres"],
    perPersonPerDay: 3,
    officialRule: "3 litres of water per person per day",
  },
  sources: [
    {
      label: "Government of the Netherlands: What does the emergency kit contain?",
      href: "https://www.government.nl/documents/question-and-answer/the-emergency-kit",
    },
    {
      label: "Denk Vooruit: Putting together an emergency kit",
      href: "https://english.denkvooruit.nl/prepare-yourself/putting-together-an-emergency-kit",
    },
  ],
  // Rijksoverheid, "Wat zit er in een noodpakket?" (checked 2026-12-16, page modified 2026-09-23):
  // 70 euro per adult and 30 euro per child, in small notes and coins.
  cashAdvice: {
    perAdult: 70,
    perChild: 30,
    source: {
      label: "Rijksoverheid: Wat zit er in een noodpakket?",
      href: "https://www.rijksoverheid.nl/onderwerpen/veiligheidsregios-en-crisisbeheersing/vraag-en-antwoord/wat-zit-er-in-een-noodpakket",
    },
  },
  kitItems: [
    { id: "light", item: "A torch, a charged power bank and spare batteries" },
    { id: "papers", item: "Copies of ID documents and a list of important phone numbers" },
    { id: "cash", item: "Cash" },
    { id: "radio", item: "A battery-powered or wind-up radio" },
    { id: "candles", item: "Candles or tea lights, and matches" },
    { id: "first-aid", item: "A first aid kit with instructions" },
    { id: "blankets", item: "Blankets" },
    { id: "tools", item: "Basic tools: hammer, saw, pliers" },
    { id: "keys", item: "Spare keys for the house and the car" },
    { id: "hygiene", item: "Toilet paper, wipes, soap or hand sanitiser, sanitary towels, toothpaste and toothbrushes" },
    { id: "whistle", item: "A whistle" },
  ],
  spelling: "uk",
  landing: {
    eyebrow: "The 72-hour booklet told you what to prepare. This is the part you fill in.",
    h1: "Your household's emergency plan, on paper, in 10 minutes.",
    sub:
      "Answer a few questions. Get a printable pack in English: your Red Folder with contacts, medication, meeting points and a 72-hour supply list in litres, plus a fridge sheet, an ICE wallet card for each person and an EVACUATED door sign. Works offline. Your answers stay on this device.",
    subShort: "Printable: contacts, medication, meeting points and a 72-hour list in litres. Works offline.",
    proof:
      "Based on the Dutch government's 72-hour advice (english.denkvooruit.nl) and the EU's call for 72 hours of supplies.",
    problemTitle: "The government told you to prepare for 72 hours. It didn't tell you where to write things down.",
    problemBullets: [
      "When the power or mobile network is down, your contacts live in a phone that's dead.",
      "In a hurry, nobody remembers which medication, which dose, or where the passports are.",
      "Official booklets give you a list. They don't fill it in for your household.",
    ],
    sameAs: "the government's 72-hour booklet",
    guidanceShort: "The booklet",
    household: "household",
  },
};
