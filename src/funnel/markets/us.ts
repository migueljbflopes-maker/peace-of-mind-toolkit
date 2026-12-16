import { MARKET_PRICES } from "@/config/pricing";
import type { Market } from "./types";

/**
 * The United States, at "/us". Water and kit items from Ready.gov "Build a
 * Kit", checked 2026-12-15: "one gallon per person per day for several
 * days, for drinking and sanitation". We size for 3 days, as everywhere.
 */
export const us: Market = {
  id: "us",
  name: "the United States",
  shortName: "United States",
  landingPath: "/us",
  defaultCountry: "US",
  price: MARKET_PRICES.us,
  emergencyNumber: "911",
  alertSystem: "Wireless Emergency Alerts",
  officialNumbers: [
    { label: "Emergency", number: "911" },
    { label: "Poison Control", number: "1-800-222-1222" },
    { label: "Local help and services", number: "211" },
    { label: "Police, non-emergency", number: null },
    { label: "Power or gas utility", number: null },
  ],
  ventilation: "HVAC and fans",
  pdfFormat: "letter",
  water: {
    unit: "gal",
    unitName: ["gallon", "gallons"],
    perPersonPerDay: 1,
    officialRule: "one gallon of water per person per day, for drinking and sanitation",
  },
  sources: [{ label: "Ready.gov: Build a Kit", href: "https://www.ready.gov/kit" }],
  kitItems: [
    { id: "radio", item: "A battery-powered or hand-crank radio, and a NOAA Weather Radio with tone alert" },
    { id: "light", item: "A flashlight and extra batteries" },
    { id: "first-aid", item: "A first aid kit" },
    { id: "whistle", item: "A whistle to signal for help" },
    { id: "mask", item: "A dust mask, plastic sheeting, scissors and duct tape" },
    { id: "sanitation", item: "Moist towelettes, garbage bags and plastic ties for personal sanitation" },
    { id: "tools", item: "A wrench or pliers to turn off utilities" },
    { id: "can-opener", item: "A manual can opener" },
    { id: "maps", item: "Local maps" },
    { id: "phone", item: "A cell phone with chargers and a backup battery" },
  ],
  spelling: "us",
  landing: {
    eyebrow: "Ready.gov says make a plan. This is the plan, filled in for your family.",
    h1: "Your family's emergency plan, on paper, in 10 minutes.",
    sub:
      "Answer a few questions. Get a printable pack: your Red Folder with contacts, medication, meeting points and a 72-hour supply list in gallons, plus a fridge sheet, an ICE wallet card for each person and an EVACUATED door sign. Works offline. Your answers stay on this device. Prints on US Letter for a 3-ring binder.",
    subShort: "Printable: contacts, medication, meeting points and a 72-hour list in gallons. Works offline.",
    proof: "Follows Ready.gov's Build a Kit guidance (ready.gov/kit): one gallon of water per person per day.",
    problemTitle: "Ready.gov tells you to make a family plan. It doesn't fill it in for you.",
    problemBullets: [
      "When the power or cell network is down, your contacts live in a phone that's dead.",
      "In a hurry, nobody remembers which medication, which dose, or where the passports are.",
      "Official guides give you a checklist. They don't fill it in for your family.",
    ],
    sameAs: "Ready.gov's family plan",
    guidanceShort: "Ready.gov",
    household: "family",
  },
};
