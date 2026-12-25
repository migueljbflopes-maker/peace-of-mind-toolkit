import type { BilingualString } from "./nl";

/**
 * The two Dutch sheets of the Netherlands folder (second Board #3 round,
 * 2026-12-25): what an NL-Alert or a neighbour is telling you, what to say to
 * 112, and a shopping list with the names on the shelf. NL-Alerts are written
 * in Dutch, sometimes with a line of English (government factsheet), and
 * their wording is not fixed: these are common phrases with our own
 * translation, not official text.
 *
 * All of them wait for a native speaker's review (i18n/nl.ts, same rule).
 */
const p = (nl: string, en: string): BilingualString => ({ nl, en, needsNativeReview: true });

export const DUTCH_SHEETS = [
  { title: "Alerts & 112 in Dutch", short: "Dutch in an emergency" },
  { title: "72-hour shopping list in Dutch", short: "Shopping list" },
] as const;

export const ALERT_PHRASES: readonly BilingualString[] = [
  p("Blijf binnen", "Stay indoors"),
  p("Ga direct naar binnen", "Go indoors immediately"),
  p("Sluit ramen en deuren", "Close windows and doors"),
  p("Zet de ventilatie uit", "Switch off the ventilation"),
  p("Blijf uit de rook", "Stay out of the smoke"),
  p("Blijf uit de buurt", "Keep away from the area"),
  p("Verlaat het gebied", "Leave the area"),
  p("Drink geen kraanwater", "Do not drink tap water"),
  p("Kook het kraanwater eerst", "Boil tap water first, for 3 minutes"),
  p("Bel 112 alleen bij nood", "Call 112 only in an emergency"),
  p("Help mensen die hulp nodig hebben", "Help people who need help"),
  p("Het gevaar is geweken", "The danger is over"),
];

export const ALERT_WORDS: readonly BilingualString[] = [
  p("stroomstoring", "power cut"),
  p("overstroming", "flood"),
  p("giftige rook", "toxic smoke"),
  p("gevaarlijke stof", "hazardous substance"),
  p("gaslek", "gas leak"),
  p("noodsteunpunt", "emergency support point"),
];

export const CALL_FIRST: BilingualString = p("Spreekt u Engels?", "Do you speak English?");
export const CALL_ADDRESS: BilingualString = p("Het is op dit adres:", "It is at this address:");

/** What the operator is likely to ask first. */
export const CALL_ASKED: BilingualString = p("Politie, brandweer of ambulance? In welke plaats?", "Police, fire or ambulance? Which town?");

export const CALL_PHRASES: readonly BilingualString[] = [
  p("Ik heb een ambulance nodig", "I need an ambulance"),
  p("Ik heb de brandweer nodig", "I need the fire brigade"),
  p("Ik heb de politie nodig", "I need the police"),
  p("Er is brand", "There is a fire"),
  p("Ik ruik gas", "I smell gas"),
  p("Er is iemand gewond", "Someone is injured"),
  p("Iemand ademt niet", "Someone is not breathing"),
  p("Iemand is bewusteloos", "Someone is unconscious"),
];

export const NEIGHBOUR_PHRASES: readonly BilingualString[] = [
  p("Kunt u mij helpen?", "Can you help me?"),
  p("Wat staat er in dit bericht?", "What does this message say?"),
  p("Heeft u stroom en water?", "Do you have power and water?"),
  p("Waar is het noodsteunpunt?", "Where is the emergency support point?"),
];

/** One line of the shopping list; `when` keeps it for the households that need it. */
export interface ShopItem extends BilingualString {
  /** Filled in with this household's own amount. */
  amount?: "water" | "meals" | "cash";
  when?: "baby" | "pets" | "medication";
}

const item = (nl: string, en: string, o: Pick<ShopItem, "amount" | "when"> = {}): ShopItem => ({ ...p(nl, en), ...o });

/** By shop, so one trip covers one column. */
export const SHOPS: readonly { shop: BilingualString; items: readonly ShopItem[] }[] = [
  {
    shop: p("Supermarkt", "Supermarket"),
    items: [
      item("Drinkwater", "Drinking water", { amount: "water" }),
      item("Eten zonder koken", "Food that needs no cooking", { amount: "meals" }),
      item("Bonen in blik", "Tinned beans"),
      item("Vis in blik", "Tinned fish"),
      item("Fruit in blik", "Tinned fruit"),
      item("Knäckebröd", "Crispbread"),
      item("Pindakaas", "Peanut butter"),
      item("Noten", "Nuts"),
      item("Houdbare melk", "Long-life milk"),
      item("Blikopener", "Tin opener"),
      item("Vuilniszakken", "Bin bags"),
      item("Babyvoeding en luiers", "Baby food and nappies", { when: "baby" }),
      item("Dierenvoer", "Pet food", { when: "pets" }),
    ],
  },
  {
    shop: p("Drogist", "Drugstore"),
    items: [
      item("Verbanddoos", "First aid kit"),
      item("Toiletpapier", "Toilet paper"),
      item("Vochtige doekjes", "Wet wipes"),
      item("Zeep of handgel", "Soap or hand gel"),
      item("Maandverband", "Sanitary towels"),
      item("Tandpasta en tandenborstels", "Toothpaste and toothbrushes"),
    ],
  },
  {
    shop: p("Bouwmarkt", "DIY store"),
    items: [
      item("Zaklamp", "Torch"),
      item("Batterijen", "Batteries"),
      item("Noodradio", "Emergency radio, battery or wind-up"),
      item("Powerbank", "Power bank"),
      item("Hamer, zaag en tang", "Hammer, saw and pliers"),
    ],
  },
  {
    shop: p("HEMA of Action", "Household shops"),
    items: [
      item("Dekens", "Blankets"),
      item("Waxinelichtjes en lucifers", "Tea lights and matches"),
      item("Fluitje", "Whistle; else a sports shop"),
    ],
  },
  {
    shop: p("Apotheek en bank", "Pharmacy and bank"),
    items: [
      item("Medicijnen (herhaalrecept)", "Medication, on a repeat prescription", { when: "medication" }),
      item("Contant geld", "Cash, small notes and coins", { amount: "cash" }),
    ],
  },
];

export const SHOP_PHRASES: readonly BilingualString[] = [p("Waar kan ik dit vinden?", "Where can I find this?"), p("Heeft u dit nog op voorraad?", "Is this still in stock?")];
