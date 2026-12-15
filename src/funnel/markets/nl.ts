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
};
