/**
 * /privacy for v1.1 (C15b): the policy names what the server keeps, for how
 * long, and lets a visitor withdraw the Google Ads consent they gave.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Privacy from "./Privacy";
import { adConsent, adIds, setAdConsent } from "@/analytics/attribution";

vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

const page = () =>
  render(
    <MemoryRouter>
      <Privacy />
    </MemoryRouter>,
  );

describe("Privacy policy v1.1", () => {
  beforeEach(() => localStorage.clear());

  it("names every server table and its retention, with the welcome@ contact", () => {
    page();
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/never reach us/i);
    expect(text).toMatch(/Purchase: your email, the Stripe payment session id/);
    expect(text).toMatch(/Supply list email/);
    expect(text).toMatch(/Waitlist/);
    expect(text).toMatch(/Survey after purchase.*linked to your email/);
    expect(text).toMatch(/Page views/);
    expect(text.match(/Up to 12 months/g)?.length).toBeGreaterThanOrEqual(3);
    expect(text).toMatch(/Plausible.*sets no cookies/);
    expect(text).toMatch(/Ad measurement is off unless you choose .Allow ad measurement./);
    expect(text).toMatch(/There is no Meta pixel or Meta script on our pages/);
    expect(text).toMatch(/Meta Platforms Ireland Ltd\./);
    expect(text).toMatch(/SHA-256/);
    expect(text).toMatch(/Your answers, your folder, its photos and your PDF are never part of it/);
    expect(text).toMatch(/our server \(not your browser\) tells Plausible about the sale/);
    expect(text).not.toMatch(/Facebook or Meta pixel, or any other tracker/);
    expect(text).toContain("welcome@am-i-ready.com");
    expect(text).not.toContain("privacy@am-i-ready.com");
  });

  it("names Shire NL B.V. as the data controller operating am-i-ready.com", () => {
    page();
    const text = document.body.textContent ?? "";
    expect(text).toMatch(/Shire NL B\.V\.[^.]*operates am-i-ready\.com[^.]*Netherlands[^.]*data controller/);
    expect(text).not.toMatch(/am-i-ready\.com is the data controller/);
  });

  it("links Meta's own privacy policy where Meta is named as joint controller", () => {
    page();
    const link = screen.getByRole("link", { name: "Meta Privacy Policy" });
    expect(link.getAttribute("href")).toBe("https://www.facebook.com/privacy/policy/");
    expect(link.getAttribute("rel")).toContain("noopener");
  });

  it("offers to withdraw ad-measurement consent only to a visitor who gave it", () => {
    page();
    expect(screen.queryByRole("button", { name: "Withdraw consent" })).toBeNull();
  });

  it("withdrawing stores the refusal", () => {
    setAdConsent(true);
    expect(adIds()).not.toBeNull();
    page();
    fireEvent.click(screen.getByRole("button", { name: "Withdraw consent" }));
    expect(adConsent()).toBe(false);
    expect(adIds()).toBeNull();
    expect(screen.queryByRole("button", { name: "Withdraw consent" })).toBeNull();
  });
});
