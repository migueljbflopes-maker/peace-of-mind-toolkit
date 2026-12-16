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

function renderPage(checkoutEnabled: boolean) {
  return render(
    <MemoryRouter>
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
    assign.mockReset();
    Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true });
  });

  it("asks for a Checkout URL for the market and goes there", async () => {
    server.result = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" };
    renderPage(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /delivered immediately/ }));
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1"));
    expect(server.calls).toEqual([["nl", { consent: true }]]);
    expect(screen.getByText(/The PDF is made on this device after payment/)).toBeTruthy();
  });

  it("says so when the payment page cannot open, and lets the visitor retry", async () => {
    server.result = { ok: false };
    renderPage(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /delivered immediately/ }));
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The payment page did not open.");
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: /Download my Red Folder/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("does not open the payment page until the immediate-delivery consent is ticked (EU digital content)", async () => {
    server.result = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" };
    renderPage(true);
    expect(screen.getByText(/lose my 14-day right of withdrawal once it is unlocked/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Tick the box above to continue to payment.");
    expect(server.calls).toEqual([]);
    expect(assign).not.toHaveBeenCalled();
    expect(screen.queryByText(/no questions/i)).toBeNull();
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
});
