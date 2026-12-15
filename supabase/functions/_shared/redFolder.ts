/**
 * The €29 / £25 / $29 Red Folder purchase (docs/BOARD_DECISIONS.md 3.4, 3.5),
 * shared by create-red-folder-checkout, verify-purchase, send-supply-list and
 * the legacy stripe-webhook. Pure: no Deno, Stripe or Supabase calls, no
 * packages (README, "Edge function dependencies"), so Vitest tests it.
 */

/** Metadata on every Red Folder Checkout Session and its payment intent. */
export const FUNNEL = "red_folder_v1_1";

export type MarketId = "nl" | "uk" | "us";
export const MARKET_IDS: readonly MarketId[] = ["nl", "uk", "us"];

/** The secret that holds each market's Stripe Price ID (the price charged). */
export const PRICE_SECRET: Record<MarketId, string> = {
  nl: "STRIPE_PRICE_ID_NL",
  uk: "STRIPE_PRICE_ID_UK",
  us: "STRIPE_PRICE_ID_US",
};

/** A market id from untrusted input; anything else is the Netherlands. */
export function marketOf(value: unknown): MarketId {
  return MARKET_IDS.includes(value as MarketId) ? (value as MarketId) : "nl";
}

/** Whether a Stripe object (session, payment intent, charge) belongs to the Red Folder funnel. */
export function isRedFolder(object: unknown): boolean {
  const metadata = (object as { metadata?: Record<string, string> | null } | null)?.metadata;
  return metadata?.funnel === FUNNEL;
}

/**
 * Whether the legacy stripe-webhook must leave this event alone (owner rule,
 * BOARD_DECISIONS 3.5): no account, no entitlement, no email. A charge or
 * a dispute carries no funnel metadata of its own, so its payment intent is
 * looked up through `paymentIntentMetadata`.
 */
export async function isRedFolderEvent(
  event: { type: string; data: { object: unknown } },
  paymentIntentMetadata: (id: string) => Promise<Record<string, string> | null>,
): Promise<boolean> {
  const object = event.data.object as { metadata?: Record<string, string> | null; payment_intent?: unknown } | null;
  if (isRedFolder(object)) return true;
  const pi = object?.payment_intent;
  const id = typeof pi === "string" ? pi : (pi as { id?: unknown } | null)?.id;
  if (typeof id !== "string") return false;
  if (typeof pi === "object" && isRedFolder(pi)) return true;
  return (await paymentIntentMetadata(id))?.funnel === FUNNEL;
}

export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 320 && EMAIL.test(value);
}

/** 32 random bytes, base64url: the unlock token in the purchase email. */
export function newUnlockToken(random: (bytes: Uint8Array) => Uint8Array = (b) => crypto.getRandomValues(b)): string {
  const bytes = random(new Uint8Array(32));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const UNLOCK_TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const CHECKOUT_SESSION_ID = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

const SYMBOL: Record<string, string> = { eur: "€", gbp: "£", usd: "$" };

/** 2900, "eur" → "€29.00". */
export function formatAmount(amount: number, currency: string): string {
  const symbol = SYMBOL[currency.toLowerCase()];
  const value = (amount / 100).toFixed(2);
  return symbol ? `${symbol}${value}` : `${value} ${currency.toUpperCase()}`;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface Email {
  subject: string;
  text: string;
  html: string;
}

/**
 * The purchase email: a receipt and the unlock link, nothing else. No PDF
 * and no answer from the folder (BOARD_DECISIONS 3.5, data-inventory 1).
 */
export function purchaseEmail(p: { amount: number; currency: string; paidAt: Date; unlockUrl: string }): Email {
  const paid = `${formatAmount(p.amount, p.currency)} paid on ${p.paidAt.toISOString().slice(0, 10)}`;
  const lines = [
    "Thank you for buying The Red Folder.",
    "",
    `Receipt: The Red Folder, one-time purchase. ${paid}.`,
    "",
    "Unlock the download on another device:",
    p.unlockUrl,
    "",
    "Your answers stay on the device where you typed them. Use this link to unlock the download on another device; you'll need to fill it in there.",
    "",
    "14-day refund, no questions: reply to this email.",
  ];
  const html = [
    `<p>Thank you for buying The Red Folder.</p>`,
    `<p><strong>Receipt:</strong> The Red Folder, one-time purchase. ${escape(paid)}.</p>`,
    `<p><a href="${escape(p.unlockUrl)}">Unlock the download on another device</a></p>`,
    `<p>Your answers stay on the device where you typed them. Use this link to unlock the download on another device; you'll need to fill it in there.</p>`,
    `<p>14-day refund, no questions: reply to this email.</p>`,
  ].join("\n");
  return { subject: `Your Red Folder receipt (${formatAmount(p.amount, p.currency)})`, text: lines.join("\n"), html };
}

// ---- the generic supply list email (/result) --------------------------------

/**
 * What the generic list needs from each market. Kept equal to
 * src/funnel/markets by supabase/functions/_shared/redFolder.test.ts.
 */
export const SUPPLY_MARKETS: Record<
  MarketId,
  { name: string; unit: string; unitName: [string, string]; perPersonPerDay: number; officialRule: string; source: string; kitItems: string[] }
> = {
  nl: {
    name: "the Netherlands",
    unit: "L",
    unitName: ["litre", "litres"],
    perPersonPerDay: 3,
    officialRule: "3 litres of water per person per day",
    source: "https://english.denkvooruit.nl/prepare-yourself/putting-together-an-emergency-kit",
    kitItems: [
      "A torch, a charged power bank and spare batteries",
      "Copies of ID documents and a list of important phone numbers",
      "Cash",
      "A battery-powered or wind-up radio",
      "Candles or tea lights, and matches",
      "A first aid kit with instructions",
      "Blankets",
      "Basic tools: hammer, saw, pliers",
      "Spare keys for the house and the car",
      "Toilet paper, wipes, soap or hand sanitiser, sanitary towels, toothpaste and toothbrushes",
      "A whistle",
    ],
  },
  uk: {
    name: "the United Kingdom",
    unit: "L",
    unitName: ["litre", "litres"],
    perPersonPerDay: 3,
    officialRule: "3 litres of drinking water per person per day",
    source: "https://beready.campaign.gov.uk/be-ready-for-emergencies/",
    kitItems: [
      "Hand sanitiser, wet wipes and bathroom products",
      "A torch and spare batteries",
      "Blankets, sleeping bags and warm clothing",
      "An FM radio, battery or wind-up",
      "A charged power bank",
      "Cash (coins and notes) and cards",
      "Copies of IDs and important documents",
      "Important phone numbers and information",
      "A first aid kit",
    ],
  },
  us: {
    name: "the United States",
    unit: "gal",
    unitName: ["gallon", "gallons"],
    perPersonPerDay: 1,
    officialRule: "one gallon of water per person per day, for drinking and sanitation",
    source: "https://www.ready.gov/kit",
    kitItems: [
      "A battery-powered or hand-crank radio, and a NOAA Weather Radio with tone alert",
      "A flashlight and extra batteries",
      "A first aid kit",
      "A whistle to signal for help",
      "A dust mask, plastic sheeting, scissors and duct tape",
      "Moist towelettes, garbage bags and plastic ties for personal sanitation",
      "A wrench or pliers to turn off utilities",
      "A manual can opener",
      "Local maps",
      "A cell phone with chargers and a backup battery",
    ],
  },
};

export const DAYS = 3;
export const MEALS_PER_PERSON_PER_DAY = 3;

/** The /result list for a household of `people`: no other answer is known here. */
export function supplyListEmail(p: { market: MarketId; people: number; appUrl: string }): Email {
  const m = SUPPLY_MARKETS[p.market];
  const water = p.people * m.perPersonPerDay * DAYS;
  const meals = p.people * MEALS_PER_PERSON_PER_DAY * DAYS;
  const who = `${p.people} ${p.people === 1 ? "person" : "people"}`;
  const sized = [
    `Drinking water: ${water} ${m.unitName[water === 1 ? 0 : 1]} (${m.perPersonPerDay} ${m.unit} × ${who} × ${DAYS} days)`,
    `Food that needs no cooking: ${meals} meals (${MEALS_PER_PERSON_PER_DAY} a day × ${who} × ${DAYS} days)`,
  ];
  const start = `${p.appUrl.replace(/\/+$/, "")}/start`;
  const text = [
    `Your 72-hour supply list for ${who}`,
    "",
    ...sized.map((l) => `- ${l}`),
    ...m.kitItems.map((l) => `- ${l}`),
    "",
    `Official guidance for ${m.name}: ${m.officialRule}. Source: ${m.source}`,
    "The number of meals is our practical estimate.",
    "",
    `Add your pets, medication and plans, and print it as your Red Folder: ${start}`,
  ].join("\n");
  const li = (l: string) => `<li>${escape(l)}</li>`;
  const html = [
    `<p><strong>Your 72-hour supply list for ${escape(who)}</strong></p>`,
    `<ul>${[...sized, ...m.kitItems].map(li).join("")}</ul>`,
    `<p>Official guidance for ${escape(m.name)}: ${escape(m.officialRule)}. <a href="${escape(m.source)}">Source</a>. The number of meals is our practical estimate.</p>`,
    `<p><a href="${escape(start)}">Add your pets, medication and plans, and print it as your Red Folder</a></p>`,
  ].join("\n");
  return { subject: `Your 72-hour supply list for ${who}`, text, html };
}

/** Sends one email through Resend's HTTP API. True only when Resend accepted it. */
export async function sendWithResend(
  fetcher: typeof fetch,
  apiKey: string,
  message: { from: string; to: string; email: Email },
): Promise<boolean> {
  try {
    const response = await fetcher("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: message.from, to: [message.to], subject: message.email.subject, text: message.email.text, html: message.email.html }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export const DEFAULT_FROM = "The Red Folder <welcome@am-i-ready.com>";
