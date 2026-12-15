/**
 * /preview with the checkout switched on (src/config/flags.ts
 * redFolderCheckout, off until C11): the button asks for a Checkout URL
 * for the visitor's market and goes there, or says it could not.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";

const server = vi.hoisted(() => ({ calls: [] as unknown[][], result: { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" } as unknown }));
vi.mock("../leads", () => ({
  startCheckout: async (...args: unknown[]) => {
    server.calls.push(args);
    return server.result;
  },
}));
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
    assign.mockReset();
    Object.defineProperty(window, "location", { value: { ...window.location, assign }, writable: true });
  });

  it("asks for a Checkout URL for the market and goes there", async () => {
    server.result = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_1" };
    renderPage(true);
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/cs_test_1"));
    expect(server.calls).toEqual([["nl"]]);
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

  it("with the flag off, the button does nothing", () => {
    renderPage(false);
    fireEvent.click(screen.getByRole("button", { name: /Download my Red Folder/ }));
    expect(server.calls).toEqual([]);
  });
});
