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

/** The company that sells the Red Folder and issues the receipt. */
export const SELLER = "Shire NL B.V., Netherlands";
export const SUPPORT_EMAIL = "welcome@am-i-ready.com";
export const PRODUCT_NAME = "The Red Folder · printable PDF";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 2026-12-16T… → "16 December 2026" (UTC, the date Stripe records). */
export function receiptDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** "€29.00 · incl. €5.03 VAT", or the amount alone where no VAT was collected. */
export function amountLine(amount: number, currency: string, amountTax = 0): string {
  const total = formatAmount(amount, currency);
  return amountTax > 0 ? `${total} · incl. ${formatAmount(amountTax, currency)} VAT` : total;
}

/**
 * Feedback 2026-12-16: for this many days after payment the buyer may edit
 * the folder on their device and download the updated PDF without paying
 * again. Mirrored in src/funnel/editAccess.ts (a test keeps them equal).
 */
export const EDIT_WINDOW_DAYS = 30;

export interface EditWindow {
  paidAt: string;
  editableUntil: string;
  canEdit: boolean;
}

/** `paidAt` + EDIT_WINDOW_DAYS, and whether `now` is still before it. An unusable date can no longer edit. */
export function editWindow(paidAt: Date, now: Date): EditWindow {
  const t = paidAt.getTime();
  if (!Number.isFinite(t)) return { paidAt: "", editableUntil: "", canEdit: false };
  const until = new Date(t + EDIT_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return { paidAt: paidAt.toISOString(), editableUntil: until.toISOString(), canEdit: now.getTime() < until.getTime() };
}

/** The things to do once the PDF is downloaded. */
export const NEXT_STEPS = [
  "Print every page on A4 or US Letter.",
  "Put them in a red ring binder.",
  "Stick the fridge sheet on the fridge and cut out the ICE wallet cards.",
  `Need to fix something? For ${EDIT_WINDOW_DAYS} days, the download link above lets you edit your answers and download the updated PDF free, on the device where you typed them.`,
] as const;

/** Durable-medium confirmation of the consent given before payment (CRD art. 8(7)). */
export const CONSENT_CONFIRMATION =
  "You asked for immediate delivery of this digital content and acknowledged that the statutory 14-day right of withdrawal ends once it is unlocked for download. Our own 14-day refund still applies.";

/** The same place in the receipt when no box was ticked: the statutory right stands. */
export const CANCEL_CONFIRMATION =
  "You have the legal right to cancel this purchase within 14 days of paying, without giving a reason. We refund the full price to the way you paid. Email us, or withdraw here:";

/**
 * The purchase email: a receipt, the unlock link and what to do next,
 * nothing else. No PDF and no answer from the folder (BOARD_DECISIONS 3.5,
 * data-inventory 1). The HTML is table-based with inline styles and no
 * images, so Gmail and Outlook render it alike and spam filters have
 * nothing to object to.
 */
export function purchaseEmail(p: { amount: number; currency: string; paidAt: Date; unlockUrl: string; amountTax?: number; consent?: boolean }): Email {
  const withdrawUrl = `${new URL(p.unlockUrl).origin}/withdraw`;
  const rights = p.consent ? CONSENT_CONFIRMATION : `${CANCEL_CONFIRMATION} ${withdrawUrl}`;
  const rightsHtml = p.consent ? escape(rights) : `${escape(CANCEL_CONFIRMATION)} <a href="${escape(withdrawUrl)}" style="color:#231e1b;">Withdraw from contract here</a>`;
  const amount = amountLine(p.amount, p.currency, p.amountTax);
  const date = receiptDate(p.paidAt);
  const rows: [string, string][] = [
    ["Product", PRODUCT_NAME],
    ["Amount paid", amount],
    ["Date", date],
    ["Issued by", SELLER],
  ];
  const privacy =
    "Print it blank and fill it in with a pen, or fill it in on screen first. What you type stays on that device, so download your PDF there. Your purchase covers your home and one other, such as your parents': open this link on their device within 30 days.";
  const support = `Not for you? Email ${SUPPORT_EMAIL} within 14 days of paying for a full refund, no reason needed. If it won't download or print, we'll fix it or refund you.`;

  const text = [
    "AM-I-READY.COM · THE RED FOLDER",
    "",
    "Payment received. Your Red Folder is unlocked.",
    "",
    "RECEIPT",
    ...rows.map(([k, v]) => `${(k + ":").padEnd(13)}${v}`),
    "",
    "Open your Red Folder:",
    p.unlockUrl,
    "",
    privacy,
    "",
    "NEXT 5 MINUTES",
    ...NEXT_STEPS.map((s, i) => `${i + 1}. ${s}`),
    "",
    "--",
    support,
    rights,
    `${SELLER} · ${SUPPORT_EMAIL}`,
  ].join("\n");

  const font = "font-family:Helvetica,Arial,sans-serif;";
  const mono = "font-family:Menlo,Consolas,'Courier New',monospace;";
  const ink = "#231e1b";
  const muted = "#514c48";
  const rule = "#ddd8cf";
  const red = "#a12623";
  const label = `${mono}font-size:11px;line-height:16px;letter-spacing:1.2px;text-transform:uppercase;color:${muted};`;
  const receiptRows = rows
    .map(
      ([k, v]) =>
        `<tr><td style="${mono}font-size:12px;line-height:18px;color:${muted};padding:10px 0;border-top:1px solid ${rule};width:120px;vertical-align:top;">${escape(k)}</td>` +
        `<td style="${mono}font-size:13px;line-height:18px;color:${ink};padding:10px 0;border-top:1px solid ${rule};vertical-align:top;">${escape(v)}</td></tr>`,
    )
    .join("");
  const steps = NEXT_STEPS.map(
    (s, i) =>
      `<tr><td style="${mono}font-size:13px;line-height:22px;color:${muted};padding:8px 12px 8px 0;border-top:1px solid ${rule};width:28px;vertical-align:top;">0${i + 1}</td>` +
      `<td style="${font}font-size:15px;line-height:22px;color:${ink};padding:8px 0;border-top:1px solid ${rule};vertical-align:top;">${escape(s)}</td></tr>`,
  ).join("");
  const url = escape(p.unlockUrl);

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your Red Folder receipt</title></head>
<body style="margin:0;padding:0;background:#f0ece5;">
<div style="display:none;max-height:0;overflow:hidden;">Receipt ${escape(amount)} · Open your Red Folder and print it in 5 minutes.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0ece5;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#fdfcf8;border:1px solid ${rule};">
<tr><td style="height:4px;line-height:4px;font-size:0;background:${red};">&nbsp;</td></tr>
<tr><td style="padding:20px 32px 0 32px;${label}">AM-I-READY.COM · THE RED FOLDER</td></tr>
<tr><td style="padding:24px 32px 0 32px;${font}font-size:26px;line-height:32px;font-weight:bold;color:${ink};">Payment received. Your Red Folder is unlocked.</td></tr>
<tr><td style="padding:28px 32px 0 32px;">
<p style="margin:0 0 8px 0;${label}">Receipt</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:1px solid ${rule};">${receiptRows}</table>
</td></tr>
<tr><td style="padding:28px 32px 0 32px;">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${red}" style="background:${red};border-radius:4px;">
<a href="${url}" style="display:inline-block;padding:15px 28px;${font}font-size:16px;line-height:20px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:4px;">Open my Red Folder &rarr;</a>
</td></tr></table>
<p style="margin:14px 0 0 0;${font}font-size:14px;line-height:21px;color:${muted};">${escape(privacy)}</p>
</td></tr>
<tr><td style="padding:32px 32px 0 32px;">
<p style="margin:0 0 8px 0;${label}">Next 5 minutes</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:1px solid ${rule};">${steps}</table>
</td></tr>
<tr><td style="padding:32px 32px 28px 32px;">
<p style="margin:0;${font}font-size:13px;line-height:20px;color:${ink};">Not for you? Email <a href="mailto:${SUPPORT_EMAIL}" style="color:${ink};">${SUPPORT_EMAIL}</a> within 14 days of paying for a full refund, no reason needed. If it won't download or print, we'll fix it or refund you.</p>
<p style="margin:12px 0 0 0;${font}font-size:11px;line-height:17px;color:${muted};">${rightsHtml}</p>
<p style="margin:12px 0 0 0;${mono}font-size:11px;line-height:17px;color:${muted};">${escape(SELLER)} · am-i-ready.com</p>
</td></tr>
</table>
</td></tr></table>
</body></html>`;

  return { subject: `Your Red Folder receipt (${formatAmount(p.amount, p.currency)})`, text, html };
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
