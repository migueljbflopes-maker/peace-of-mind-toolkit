/**
 * /success and /unlock (BOARD_DECISIONS 3.5, C11): the page unlocks only on
 * the server's word, builds the PDF in the browser before the click, and
 * asks the two one-click questions.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";
import { UNLOCK_STORAGE_KEY } from "../unlockStorage";
import { onTrack } from "@/analytics/track";

const server = vi.hoisted(() => ({
  verify: [] as unknown[],
  survey: [] as unknown[][],
  result: { ok: true, purchaseId: "p-1", market: "nl", unlockToken: "T".repeat(43), receiptSent: true } as unknown,
  surveyOk: true,
}));
vi.mock("../leads", () => ({
  verifyPurchase: async (proof: unknown) => {
    server.verify.push(proof);
    return server.result;
  },
  answerSurvey: async (...args: unknown[]) => {
    server.survey.push(args);
    return server.surveyOk;
  },
}));
vi.mock("../pdf/lazy", () => ({ buildRedFolderBlob: async () => new Blob(["%PDF-1.3"], { type: "application/pdf" }) }));
vi.mock("@/components/Navbar", () => ({ default: () => null }));

import SuccessPage, { UnlockPage } from "./SuccessPage";

function renderAt(url: string) {
  // As in a browser, the address bar shows the page: code outside React
  // (analytics, getMarket) reads window.location, and "/" is always the
  // Netherlands since SEO_MASTERPLAN S1.2.
  window.history.replaceState(null, "", url);
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/success" element={<SuccessPage />} />
        <Route path="/unlock" element={<UnlockPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SuccessPage / UnlockPage", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem("amiready.funnel.check.v1", JSON.stringify(JANSEN_CHECK));
    localStorage.setItem("amiready.funnel.folder.v1", JSON.stringify(JANSEN_FOLDER));
    server.verify = [];
    server.survey = [];
    server.result = { ok: true, purchaseId: "p-1", market: "nl", unlockToken: "T".repeat(43), receiptSent: true };
    server.surveyOk = true;
    URL.createObjectURL = vi.fn(() => "blob:red-folder");
    URL.revokeObjectURL = vi.fn();
  });

  it("unlocks a verified session: stores the token, offers the download and the survey", async () => {
    renderAt("/success?session_id=cs_test_abcdefghij1");
    expect(screen.getByRole("status")).toHaveTextContent("Checking your payment");
    expect(await screen.findByRole("heading", { name: "Payment received. Your Red Folder is unlocked." })).toBeTruthy();
    expect(server.verify).toEqual([{ sessionId: "cs_test_abcdefghij1" }]);
    expect(JSON.parse(localStorage.getItem(UNLOCK_STORAGE_KEY)!)).toEqual({ token: "T".repeat(43), purchaseId: "p-1", market: "nl" });
    expect(screen.getByRole("note")).toHaveTextContent("We've also emailed you a receipt");

    const link = await screen.findByRole("link", { name: /Download my Red Folder \(PDF\)/ });
    expect(link.getAttribute("href")).toBe("blob:red-folder");
    expect(link.getAttribute("download")).toBe("The-Jansen-household-Red-Folder.pdf");

    expect(screen.getByText(/merge your scanned passports/)).toBeTruthy();
    expect(screen.getByText(/Would you pay €49\/year/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Yes, I'd use this" }));
    await waitFor(() => expect(server.survey).toEqual([["p-1", "compiler", "yes"]]));
    expect(screen.getByText("Thanks, noted.")).toBeTruthy();
  });

  it("claims the receipt email only when the provider accepted it", async () => {
    server.result = { ok: true, purchaseId: "p-1", market: "nl", unlockToken: "T".repeat(43), receiptSent: false };
    renderAt("/success?session_id=cs_test_abcdefghij1");
    expect(await screen.findByRole("note")).toHaveTextContent("We could not email your receipt yet.");
    expect(screen.queryByText(/We've also emailed you/)).toBeNull();
  });

  it("says 'noted' only once the survey answer is stored", async () => {
    server.surveyOk = false;
    renderAt("/success?session_id=cs_test_abcdefghij1");
    fireEvent.click(await screen.findByRole("button", { name: "Yes, I'd use this" }));
    expect(await screen.findByText("That didn't save. Please try again.")).toBeTruthy();
    expect(screen.queryByText("Thanks, noted.")).toBeNull();
  });

  it("asks in the buyer's market's currency", async () => {
    server.result = { ok: true, purchaseId: "p-2", market: "us", unlockToken: "U".repeat(43), receiptSent: true };
    renderAt("/success?session_id=cs_test_abcdefghij1");
    expect(await screen.findByText(/Would you pay \$49\/year/)).toBeTruthy();
  });

  it("unlocks nothing when the server says no, or without a session id", async () => {
    server.result = { ok: false, reason: "not_unlocked" };
    renderAt("/success?session_id=cs_test_abcdefghij1");
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not confirm this payment.");
    expect(localStorage.getItem(UNLOCK_STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("link", { name: /Download/ })).toBeNull();
  });

  it("without a session id, asks the server nothing", async () => {
    renderAt("/success");
    expect(await screen.findByRole("alert")).toHaveTextContent("We could not confirm this payment.");
    expect(server.verify).toEqual([]);
  });

  it("offers a retry when the server cannot be reached", async () => {
    server.result = { ok: false, reason: "unavailable" };
    renderAt("/success?session_id=cs_test_abcdefghij1");
    fireEvent.click(await screen.findByRole("button", { name: "Check again" }));
    await waitFor(() => expect(server.verify).toHaveLength(2));
  });

  it("/unlock with the email token unlocks this device", async () => {
    server.result = { ok: true, purchaseId: "p-1", market: "uk", receiptSent: true };
    renderAt(`/unlock?token=${"T".repeat(43)}`);
    expect(await screen.findByRole("heading", { name: "Your Red Folder is unlocked on this device." })).toBeTruthy();
    expect(server.verify).toEqual([{ token: "T".repeat(43) }]);
    expect(JSON.parse(localStorage.getItem(UNLOCK_STORAGE_KEY)!).market).toBe("uk");
    expect(screen.queryByText(/merge your scanned passports/)).toBeNull();
  });

  it("on a device without the answers (paid first, or a second home), offers the blank PDF now and the way to fill it in", async () => {
    localStorage.removeItem("amiready.funnel.folder.v1");
    localStorage.removeItem("amiready.funnel.check.v1");
    renderAt(`/unlock?token=${"T".repeat(43)}`);
    expect(await screen.findByText(/Nothing is filled in on this device yet/)).toBeTruthy();
    const link = await screen.findByRole("link", { name: "Download the blank Red Folder (PDF)" }, { timeout: 20_000 });
    expect(link.getAttribute("download")).toBe("Red-Folder-blank.pdf");
    // The counts size this PDF only; nothing is stored as an answer.
    fireEvent.click(screen.getByRole("button", { name: "More children" }));
    expect(localStorage.getItem("amiready.funnel.check.v1")).toBeNull();
    expect(screen.getByRole("link", { name: "Fill in my Red Folder" }).getAttribute("href")).toBe("/start");
  });

  it("counts the purchase once, with its market and value, and never on /unlock", async () => {
    const events: unknown[] = [];
    const off = onTrack((event, props) => events.push([event, props]));
    server.result = { ok: true, purchaseId: "p-2", market: "us", unlockToken: "U".repeat(43), receiptSent: true };
    const first = renderAt("/success?session_id=cs_test_abcdefghij1");
    await screen.findByRole("heading", { name: "Payment received. Your Red Folder is unlocked." });
    first.unmount();
    renderAt("/success?session_id=cs_test_abcdefghij1");
    await waitFor(() => expect(server.verify).toHaveLength(2));
    await screen.findByRole("heading", { name: "Payment received. Your Red Folder is unlocked." });
    renderAt(`/unlock?token=${"U".repeat(43)}`);
    await waitFor(() => expect(server.verify).toHaveLength(3));
    off();
    const purchases = events.filter((e) => (e as [string])[0] === "purchase");
    expect(purchases).toEqual([["purchase", { value: 29, market: "us" }]]);
  });

  describe("30 days of free edits (feedback 2026-12-16)", () => {
    const WINDOW = { paidAt: "2098-12-16T10:00:00.000Z", editableUntil: "2099-01-15T10:00:00.000Z", canEdit: true };

    it("stores only the session id and the two dates, and offers to edit and regenerate", async () => {
      server.result = { ok: true, purchaseId: "p-1", market: "nl", unlockToken: "T".repeat(43), receiptSent: true, ...WINDOW };
      renderAt("/success?session_id=cs_test_abcdefghij1");
      const edit = await screen.findByRole("link", { name: /Edit details & regenerate PDF/ });
      expect(edit.getAttribute("href")).toBe("/folder?edit=1");
      expect(screen.getByText("Free updates until 15 January 2099 on this device")).toBeTruthy();
      expect(JSON.parse(localStorage.getItem("amiready.funnel.paid.v1")!)).toEqual({
        sessionId: "cs_test_abcdefghij1",
        paidAt: WINDOW.paidAt,
        editableUntil: WINDOW.editableUntil,
      });
    });

    it("offers a local .json backup of the answers", async () => {
      server.result = { ok: true, purchaseId: "p-1", market: "nl", unlockToken: "T".repeat(43), receiptSent: true, ...WINDOW };
      URL.createObjectURL = vi.fn(() => "blob:backup");
      renderAt("/success?session_id=cs_test_abcdefghij1");
      const backup = await screen.findByRole("link", { name: "Save local backup (.json)" });
      expect(backup.getAttribute("download")).toMatch(/^red-folder-backup-\d{4}-\d{2}-\d{2}\.json$/);
    });

    it("after the 30 days, the email link no longer unlocks a download", async () => {
      server.result = { ok: true, purchaseId: "p-1", market: "nl", receiptSent: true, paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z", canEdit: false };
      renderAt(`/unlock?token=${"T".repeat(43)}`);
      expect(await screen.findByText(/Your 30 days of free updates ended on 31 October 2026/)).toBeTruthy();
      expect(screen.queryByRole("link", { name: /Download my Red Folder/ })).toBeNull();
      expect(screen.queryByRole("link", { name: /Edit details/ })).toBeNull();
    });
  });
});
