import { beforeEach, describe, expect, it } from "vitest";
import { EDIT_WINDOW_DAYS as SERVER_DAYS } from "../../../supabase/functions/_shared/redFolder";
import { EDIT_ACCESS_KEY, EDIT_WINDOW_DAYS, activeEditAccess, formatEditDate, loadEditAccess, saveEditAccess } from "./editAccess";

describe("30 days of free edits on this device (feedback 2026-12-16)", () => {
  beforeEach(() => localStorage.clear());

  it("the window has the same length on the device and on the server", () => {
    expect(EDIT_WINDOW_DAYS).toBe(30);
    expect(EDIT_WINDOW_DAYS).toBe(SERVER_DAYS);
  });

  it("keeps only the session id and two dates, never anything about the payment", () => {
    saveEditAccess({ sessionId: "cs_test_abc1234567", paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z" });
    const raw = JSON.parse(localStorage.getItem(EDIT_ACCESS_KEY)!);
    expect(Object.keys(raw).sort()).toEqual(["editableUntil", "paidAt", "sessionId"]);
    expect(loadEditAccess()).toEqual({ sessionId: "cs_test_abc1234567", paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z" });
  });

  it("is active until editableUntil, then no longer", () => {
    saveEditAccess({ sessionId: "", paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2027-01-15T10:00:00.000Z" });
    expect(activeEditAccess(new Date("2027-01-15T09:59:00Z"))?.editableUntil).toBe("2027-01-15T10:00:00.000Z");
    expect(activeEditAccess(new Date("2027-01-15T10:00:00Z"))).toBeNull();
  });

  it("ignores missing, broken or made-up stored values", () => {
    expect(activeEditAccess(new Date())).toBeNull();
    localStorage.setItem(EDIT_ACCESS_KEY, "{not json");
    expect(loadEditAccess()).toBeNull();
    localStorage.setItem(EDIT_ACCESS_KEY, JSON.stringify({ sessionId: 3, paidAt: "x", editableUntil: "yesterday" }));
    expect(loadEditAccess()).toBeNull();
    // A window longer than 30 days after payment is not believed.
    localStorage.setItem(EDIT_ACCESS_KEY, JSON.stringify({ sessionId: "", paidAt: "2026-12-16T10:00:00.000Z", editableUntil: "2030-01-01T00:00:00.000Z" }));
    expect(loadEditAccess()).toBeNull();
  });

  it("formats the end date for people: 15 January 2027", () => {
    expect(formatEditDate("2027-01-15T10:00:00.000Z")).toBe("15 January 2027");
  });
});
