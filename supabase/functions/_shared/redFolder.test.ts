import { describe, expect, it, vi } from "vitest";
import { MARKETS } from "../../../src/funnel/markets/registry";
import {
  CHECKOUT_SESSION_ID,
  FUNNEL,
  PRICE_SECRET,
  SUPPLY_MARKETS,
  UNLOCK_TOKEN,
  formatAmount,
  isRedFolderEvent,
  marketOf,
  newUnlockToken,
  purchaseEmail,
  sendWithResend,
  supplyListEmail,
} from "./redFolder";

describe("Red Folder purchase helpers (C10)", () => {
  it("maps each market to its price secret and falls back to the Netherlands", () => {
    expect(PRICE_SECRET).toEqual({ nl: "STRIPE_PRICE_ID_NL", uk: "STRIPE_PRICE_ID_UK", us: "STRIPE_PRICE_ID_US" });
    for (const id of Object.keys(MARKETS)) expect(PRICE_SECRET[marketOf(id)], id).toBe(MARKETS[id as keyof typeof MARKETS].price.stripePriceSecret);
    expect(marketOf("fr")).toBe("nl");
    expect(marketOf(undefined)).toBe("nl");
  });

  it("recognises Red Folder events, including charges and disputes through their payment intent", async () => {
    const none = vi.fn(async () => null);
    const mine = { metadata: { funnel: FUNNEL } };
    expect(await isRedFolderEvent({ type: "checkout.session.completed", data: { object: mine } }, none)).toBe(true);
    expect(await isRedFolderEvent({ type: "payment_intent.succeeded", data: { object: mine } }, none)).toBe(true);
    expect(await isRedFolderEvent({ type: "checkout.session.completed", data: { object: { metadata: {} } } }, none)).toBe(false);
    expect(none).not.toHaveBeenCalled();

    const lookup = vi.fn(async (id: string) => (id === "pi_red" ? { funnel: FUNNEL } : { purchase_type: "guest" }));
    expect(await isRedFolderEvent({ type: "charge.refunded", data: { object: { metadata: {}, payment_intent: "pi_red" } } }, lookup)).toBe(true);
    expect(await isRedFolderEvent({ type: "charge.dispute.created", data: { object: { payment_intent: "pi_old" } } }, lookup)).toBe(false);
    expect(await isRedFolderEvent({ type: "invoice.payment_succeeded", data: { object: { metadata: null } } }, lookup)).toBe(false);
  });

  it("makes unguessable unlock tokens and checks session ids", () => {
    const a = newUnlockToken();
    expect(a).toMatch(UNLOCK_TOKEN);
    expect(newUnlockToken()).not.toBe(a);
    expect(CHECKOUT_SESSION_ID.test("cs_test_a1B2c3D4e5F6g7")).toBe(true);
    expect(CHECKOUT_SESSION_ID.test("cs_test_'; drop")).toBe(false);
  });

  it("the purchase email holds the receipt and the unlock link, nothing from the folder", () => {
    const email = purchaseEmail({ amount: 2500, currency: "gbp", paidAt: new Date("2026-12-15T10:00:00Z"), unlockUrl: "https://am-i-ready.com/unlock?token=abc" });
    expect(email.subject).toBe("Your Red Folder receipt (£25.00)");
    expect(email.text).toContain("Amount paid: £25.00");
    expect(email.text).toContain("Date:        15 December 2026");
    expect(email.text).toContain("Issued by:   Shire NL B.V., Netherlands");
    expect(email.text).toContain("https://am-i-ready.com/unlock?token=abc");
    expect(email.text).toContain("What you type stays on that device");
    expect(email.html).toContain('href="https://am-i-ready.com/unlock?token=abc"');
    expect(email.text + email.html).not.toMatch(/\.pdf|attachment|<img/i);
    expect(formatAmount(2900, "usd")).toBe("$29.00");
  });

  it("the receipt names the VAT Stripe collected, the next steps support, and our own 14-day refund beside the statutory waiver (Board #3)", () => {
    const email = purchaseEmail({ consent: true, amount: 2900, amountTax: 503, currency: "eur", paidAt: new Date("2026-12-16T10:00:00Z"), unlockUrl: "https://am-i-ready.com/unlock?token=abc&m=nl" });
    for (const part of [email.text, email.html]) {
      expect(part).toContain("AM-I-READY.COM · THE RED FOLDER");
      expect(part).toContain("€29.00 · incl. €5.03 VAT");
      expect(part).toContain("16 December 2026");
      expect(part).toContain("Shire NL B.V., Netherlands");
      expect(part).toContain("Stick the fridge sheet on the fridge and cut out the ICE wallet cards.");
      expect(part).not.toMatch(/8 pages|8-page/);
      expect(part).toContain("welcome@am-i-ready.com");
      expect(part).toContain("we'll fix it or refund you.");
      expect(part).toContain("14-day right of withdrawal ends once it is unlocked");
      expect(part).toContain("within 14 days of paying for a full refund, no reason needed");
      expect(part).toContain("Our own 14-day refund still applies.");
    }
    expect(email.html).toContain('href="https://am-i-ready.com/unlock?token=abc&amp;m=nl"');
  });

  it("without the box, the receipt confirms the statutory 14 days and never says they ended (owner, 2026-12-25)", () => {
    const email = purchaseEmail({ amount: 2900, currency: "eur", paidAt: new Date("2026-12-25T10:00:00Z"), unlockUrl: "https://am-i-ready.com/unlock?token=abc&m=nl" });
    for (const part of [email.text, email.html]) {
      expect(part).toContain("You have the legal right to cancel this purchase within 14 days of paying");
      expect(part).not.toMatch(/right of withdrawal ends|acknowledged/);
      expect(part).toContain("https://am-i-ready.com/withdraw");
    }
  });

  it("the receipt explains the 30 days of free edits and re-downloads on the same device (feedback 2026-12-16)", () => {
    const email = purchaseEmail({ amount: 2900, currency: "eur", paidAt: new Date("2026-12-16T10:00:00Z"), unlockUrl: "https://am-i-ready.com/unlock?token=abc&m=nl" });
    const step = "Need to fix something? For 30 days, the download link above lets you edit your answers and download the updated PDF free, on the device where you typed them.";
    expect(email.text).toContain(step);
    expect(email.html).toContain(step);
  });

  it("the generic supply list matches the funnel's markets and carries only the household size", () => {
    for (const market of Object.values(MARKETS)) {
      const m = SUPPLY_MARKETS[market.id];
      expect(m.kitItems, market.id).toEqual(market.kitItems.map((k) => k.item));
      expect(m.perPersonPerDay).toBe(market.water.perPersonPerDay);
      expect(m.unitName).toEqual(market.water.unitName);
      expect(m.officialRule).toBe(market.water.officialRule);
      expect(market.sources.map((s) => s.href)).toContain(m.source);
    }
    const us = supplyListEmail({ market: "us", people: 3, appUrl: "https://am-i-ready.com/" });
    expect(us.subject).toBe("Your 72-hour supply list for 3 people");
    expect(us.text).toContain("Drinking water: 9 gallons (1 gal × 3 people × 3 days)");
    expect(us.text).toContain("Food that needs no cooking: 27 meals");
    expect(us.text).toContain("https://am-i-ready.com/start");
    const nl = supplyListEmail({ market: "nl", people: 1, appUrl: "https://am-i-ready.com" });
    expect(nl.text).toContain("Drinking water: 9 litres (3 L × 1 person × 3 days)");
  });

  it("reports a send as done only when Resend accepted it", async () => {
    const email = { subject: "s", text: "t", html: "h" };
    const ok = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendWithResend(ok as unknown as typeof fetch, "re_x", { from: "f", to: "a@b.nl", email })).toBe(true);
    const [url, init] = ok.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(JSON.parse(init.body as string)).toEqual({ from: "f", to: ["a@b.nl"], subject: "s", text: "t", html: "h" });
    expect(await sendWithResend((async () => new Response("{}", { status: 422 })) as unknown as typeof fetch, "k", { from: "f", to: "a@b.nl", email })).toBe(false);
    expect(await sendWithResend((async () => { throw new Error("offline"); }) as unknown as typeof fetch, "k", { from: "f", to: "a@b.nl", email })).toBe(false);
  });
});
