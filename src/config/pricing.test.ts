/**
 * Conversion sprint C3 (docs/BOARD_DECISIONS.md section 4): the price shown
 * comes from one source, src/config/pricing.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { parsePriceEur, PRICE_EUR, PRICE_LABEL, LEGACY_RISKFUNNEL_PRICE_EUR, MARKET_PRICES } from "./pricing";

describe("the Red Folder price", () => {
  it("is €29 unless the build says otherwise", () => {
    expect(PRICE_EUR).toBe(29);
    expect(PRICE_LABEL).toBe("€29");
    expect(parsePriceEur(undefined)).toBe(29);
    expect(parsePriceEur("")).toBe(29);
  });

  it("moves to €39 with a build variable, and refuses anything that is not whole euros", () => {
    expect(parsePriceEur("39")).toBe(39);
    for (const bad of ["39.5", "-1", "0", "abc", "1000"]) {
      expect(() => parsePriceEur(bad), bad).toThrow(/whole number of euros/);
    }
  });

  it("each market has its own price and Stripe secret: EUR 29 NL, GBP 25 UK, USD 29 US", () => {
    expect(MARKET_PRICES.nl).toEqual({ currency: "EUR", amount: 29, label: "\u20ac29", stripePriceSecret: "STRIPE_PRICE_ID_NL" });
    expect(MARKET_PRICES.uk).toEqual({ currency: "GBP", amount: 25, label: "\u00a325", stripePriceSecret: "STRIPE_PRICE_ID_UK" });
    expect(MARKET_PRICES.us).toEqual({ currency: "USD", amount: 29, label: "$" + "29", stripePriceSecret: "STRIPE_PRICE_ID_US" });
  });

  it("the legacy /riskfunnel wallet keeps the amount its server function charges", () => {
    const fn = fs.readFileSync(path.resolve("supabase/functions/create-payment-intent/index.ts"), "utf8");
    expect(fn).toContain(`amount: ${LEGACY_RISKFUNNEL_PRICE_EUR * 100}`);
  });
});

/** Every .ts/.tsx file under src/, tests excluded. */
function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

describe("no product price is written into a component", () => {
  it("no file under src/ but src/config/pricing.ts names a product price in euros, pounds or dollars, or its amount in cents", () => {
    const pattern = /€\s?(29|39|49)\b|\b(29|39|49)\s?€|£\s?(25|29|35)\b|\$\s?(25|29|39)\b|\b(2900|3900|4900)\b/;
    const offenders = sources(path.resolve("src"))
      .filter((file) => !file.endsWith(path.join("src", "config", "pricing.ts")))
      .flatMap((file) =>
        fs
          .readFileSync(file, "utf8")
          .split("\n")
          .map((line, index) => ({ file: path.relative(process.cwd(), file), line: index + 1, text: line.trim() }))
          .filter(({ text }) => pattern.test(text)),
      );
    expect(offenders).toEqual([]);
  });
});
