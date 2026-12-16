/**
 * /folder after a purchase (feedback 2026-12-16): inside the 30 days a
 * banner says the paid folder is active and leads straight to the updated
 * PDF; a backup made on /success can be restored here, on this device only.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../pdf/jansenFixture";
import { makeBackup } from "../edit/backup";
import { FOLDER_STORAGE_KEY } from "../folderStorage";

vi.mock("@/components/Navbar", () => ({ default: () => null }));

import FolderPage from "./FolderPage";

function renderAt(url = "/folder") {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <FolderPage />
    </MemoryRouter>,
  );
}

describe("FolderPage: paid edits and local backup", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
    localStorage.clear();
    localStorage.setItem("amiready.funnel.check.v1", JSON.stringify(JANSEN_CHECK));
    localStorage.setItem(FOLDER_STORAGE_KEY, JSON.stringify(JANSEN_FOLDER));
    localStorage.setItem("amiready.funnel.folder.section.v1", "3");
  });

  it("inside the 30 days, shows the active banner and a direct way to the updated PDF", () => {
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "cs_test_1234567890", paidAt: "2099-01-01T10:00:00.000Z", editableUntil: "2099-01-31T10:00:00.000Z" }));
    renderAt("/folder?edit=1");
    expect(screen.getByText("Paid Red Folder active until 31 January 2099 — edit anything and re-download free")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Generate & download updated PDF" }).getAttribute("href")).toBe("/preview");
    // ?edit=1 opens the builder at its first section.
    expect(screen.getByText("Section 1/5")).toBeTruthy();
  });

  it("without a paid window, no banner", () => {
    localStorage.setItem("amiready.funnel.paid.v1", JSON.stringify({ sessionId: "", paidAt: "2026-10-01T10:00:00.000Z", editableUntil: "2026-10-31T10:00:00.000Z" }));
    renderAt();
    expect(screen.queryByText(/Paid Red Folder active/)).toBeNull();
    expect(screen.queryByRole("link", { name: "Generate & download updated PDF" })).toBeNull();
  });

  it("restores a backup file into this device's folder", async () => {
    localStorage.removeItem(FOLDER_STORAGE_KEY);
    renderAt();
    const backup = makeBackup({ ...JANSEN_FOLDER, homeAddress: "Restored 1, Utrecht" }, JANSEN_CHECK, new Date());
    const file = new File([backup], "red-folder-backup-2026-12-16.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Restore backup (.json)"), { target: { files: [file] } });
    expect(await screen.findByText("Backup restored on this device.")).toBeTruthy();
    await waitFor(() => expect(JSON.parse(localStorage.getItem(FOLDER_STORAGE_KEY)!).homeAddress).toBe("Restored 1, Utrecht"));
  });

  it("refuses a file that is not a backup", async () => {
    renderAt();
    const file = new File(["hello"], "notes.json", { type: "application/json" });
    fireEvent.change(screen.getByLabelText("Restore backup (.json)"), { target: { files: [file] } });
    expect(await screen.findByText("That file is not a Red Folder backup.")).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(FOLDER_STORAGE_KEY)!).homeAddress).toBe(JANSEN_FOLDER.homeAddress);
  });
});
