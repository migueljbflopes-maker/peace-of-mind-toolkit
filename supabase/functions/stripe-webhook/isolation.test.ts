import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// BOARD_DECISIONS 3.5: the legacy webhook answers 200 and does nothing for a
// Red Folder event. The decision itself is tested in
// supabase/functions/_shared/redFolder.test.ts; this checks where it sits.
describe("stripe-webhook leaves Red Folder purchases alone", () => {
  const source = readFileSync("supabase/functions/stripe-webhook/index.ts", "utf8");
  const check = source.indexOf("if (await isRedFolderEvent(event,");

  it("checks every verified event before any write, email or handler", () => {
    expect(check).toBeGreaterThan(source.indexOf("constructEventAsync"));
    for (const later of ['.from("stripe_events")', "switch (event.type)", "sendEmail(", "sendWelcomeWithDedup("]) {
      expect(source.indexOf(later), later).toBeGreaterThan(check);
    }
  });

  it("returns 200 without touching anything", () => {
    const block = source.slice(check, source.indexOf("\n    }\n", check));
    expect(block).toContain("status: 200");
    expect(block).not.toMatch(/supabase\.|sendEmail|insert|update/);
  });
});
