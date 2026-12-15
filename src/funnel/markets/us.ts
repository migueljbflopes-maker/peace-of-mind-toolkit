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
};
