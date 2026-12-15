import { describe, it, expect, vi, beforeEach } from "vitest";

const db = vi.hoisted(() => ({ inserts: [] as { table: string; row: unknown }[], error: null as unknown }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      insert: async (row: unknown) => {
        db.inserts.push({ table, row });
        return { error: db.error };
      },
    }),
  },
}));

import { isValidEmail, saveLead } from "./leads";

describe("saveLead (docs/data-inventory.md: leads)", () => {
  beforeEach(() => {
    db.inserts = [];
    db.error = null;
  });

  it("sends exactly email, country and household size", async () => {
    expect(await saveLead({ email: " a@b.nl ", country: "NL", householdSize: 3 })).toEqual({ ok: true });
    expect(db.inserts).toEqual([{ table: "leads", row: { email: "a@b.nl", country: "NL", household_size: 3 } }]);
  });

  it("sends nothing for an invalid email", async () => {
    expect(await saveLead({ email: "not-an-email", country: "NL", householdSize: 1 })).toEqual({ ok: false });
    expect(db.inserts).toEqual([]);
  });

  it("reports a server error as a failure", async () => {
    db.error = { message: "nope" };
    expect(await saveLead({ email: "a@b.nl", country: "NL", householdSize: 1 })).toEqual({ ok: false });
  });

  it("validates emails", () => {
    expect(isValidEmail("x@y.com")).toBe(true);
    expect(isValidEmail("x@y")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});
