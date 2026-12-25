/**
 * /preview with the checkout switched on (src/config/flags.ts
 * redFolderCheckout, off until C11): the button asks for a Checkout URL
 * for the visitor's market and goes there, or says it could not.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";

const server = vi.hoisted(() => ({
  calls: [] as unknown[][],
  result: { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" } as unknown,
  owned: { ok: false, reason: "not_unlocked" } as unknown,
}));
vi.mock("../leads", () => ({
  startCheckout: async (...args: unknown[]) => {
    server.calls.push(args);
    return server.result;
  },
  verifyPurchase: async () => server.owned,
}));
vi.mock("../pdf/lazy", () => ({ buildRedFolderBlob: async () => new Blob(["%PDF"]), countRedFolderPages: async () => 11 }));
vi.mock("@/components/Navbar", () => ({ default: () => null }));

import PreviewPage from "./PreviewPage";

function renderPage(checkoutEnabled: boolean, url = "/preview") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <PreviewPage checkoutEnabled={checkoutEnabled} />
    </MemoryRouter>,
  );
}

describe("PreviewPage checkout", () => {
  const assign = vi.fn();
  beforeEach(() => {
    localStorage.setItem("amiready.funnel.check.v1", JSON.stringify(JANSEN_CHECK));
    localStorage.setItem("amiready.funnel.folder.v1", JSON.stringify(JANSEN_FOLDER));
    server.calls = [];
    server.owned = { ok: false, reason: "not_unlocked" };
    localStorage.removeItem("amiready.funnel.unlock.v1");
    localStorage.removeItem("amiready.funnel.paid.v1");
    assign.mockReset();
    Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true });
  });

  it("asks for a Checkout URL for the market and goes there", async () => {
    server.result = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" };
    renderPage(true);
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1"));
    expect(server.calls).toEqual([["nl", { consent: false }]]);
    expect(screen.getByText(/The PDF is made on this device after payment/)).toBeTruthy();
  });

  it("says so when the payment page cannot open, and lets the visitor retry", async () => {
    server.result = { ok: false };
    renderPage(true);
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The payment page did not open.");
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: /Download my Red Folder/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("does not open the payment page until the immediate-delivery consent is ticked (UK)", async () => {
    server.result = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" };
    renderPage(true, "/preview?m=uk");
    expect(screen.getByText(/lose my statutory 14-day right of withdrawal once it is unlocked/)).toBeTruthy();
    sessionStorage.removeItem("amiready.funnel.market.v1");
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Tick the box above to continue to payment.");
    expect(server.calls).toEqual([]);
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByText(/within 14 days of paying for a full refund/)).toBeTruthy();
  });

  it("asks Dutch buyers for no consent, and links to their right to cancel", () => {
    renderPage(true);
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByText(/Not for you/)).toBeNull();
    expect(screen.getByRole("link", { name: "Terms and your 14-day right to cancel" }).getAttribute("href")).toBe("/terms#digital-content");
  });

  it("with the flag off, the button does nothing", () => {
    renderPage(false);
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(server.calls).toEqual([]);
  });

  it("after a purchase on this device, offers the download instead of the payment, once the server agrees", async () => {
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token: "T".repeat(43), purchaseId: "p-1", market: "nl" }));
    server.owned = { ok: true, purchaseId: "p-1", market: "nl" };
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    renderPage(true);
    expect(await screen.findByText("You've already bought your Red Folder on this device.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Download my Red Folder —/ })).toBeNull();
  });

  it("inside the 30 days, a banner replaces the paywall and the button downloads the updated PDF free (feedback 2026-12-16)", async () => {
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token: "T".repeat(43), purchaseId: "p-1", market: "nl" }));
    server.owned = { ok: true, purchaseId: "p-1", market: "nl", canEdit: true, paidAt: "2098-12-16T10:00:00.000Z", editableUntil: "2099-01-15T10:00:00.000Z" };
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    renderPage(true);
    expect(await screen.findByText("Paid Red Folder active until 15 January 2099 — edit anything and re-download free")).toBeTruthy();
    expect(await screen.findByRole("link", { name: /Generate & download updated PDF/ })).toBeTruthy();
    // Nothing left to pay: no price on the page.
    expect(screen.queryByText(/€29/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Download my Red Folder —/ })).toBeNull();
  });

  it("after the 30 days, the paywall is back", async () => {
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token: "T".repeat(43), purchaseId: "p-1", market: "nl" }));
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "", paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z" }));
    server.owned = { ok: true, purchaseId: "p-1", market: "nl", canEdit: false, paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z" };
    renderPage(true);
    await waitFor(() => expect(screen.getByRole("button", { name: /Download my Red Folder —/ })).toBeTruthy());
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText(/Paid Red Folder active/)).toBeNull();
    expect(screen.queryByText("You've already bought your Red Folder on this device.")).toBeNull();
  });

  it("offline inside the 30 days, the window stored on this device still lets the buyer download", async () => {
    localStorage.setItem("amiready.funnel.unlock.v1", JSON.stringify({ token: "T".repeat(43), purchaseId: "p-1", market: "nl" }));
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "", paidAt: "2099-01-01T10:00:00.000Z", editableUntil: "2099-01-31T10:00:00.000Z" }));
    server.owned = { ok: false, reason: "unavailable" };
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    renderPage(true);
    expect(await screen.findByRole("link", { name: /Generate & download updated PDF/ })).toBeTruthy();
    // Nothing left to pay: no price on the page.
    expect(screen.queryByText(/€29/)).toBeNull();
  });
});

