import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { JANSEN_CHECK, JANSEN_FOLDER } from "../src/funnel/pdf/jansenFixture";

// The page viewer of /preview (record and repaint) and the PDF code it runs
// load only on /preview, by dynamic import: the landing pages keep their
// initial bundle (owner rule of 2026-12-16).

const VIEWER_MARK = "PREVIEW · PAY TO DOWNLOAD CLEAN PRINT PDF";

/** The text of every script the page loaded. */
async function scriptsOf(page: Page, path: string): Promise<string> {
  const bodies: Promise<string>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") bodies.push(response.text().catch(() => ""));
  });
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  return (await Promise.all(bodies)).join("\n");
}

for (const path of ["/", "/uk", "/us"]) {
  test(`${path} loads neither the page viewer nor the PDF code`, async ({ page }) => {
    const scripts = await scriptsOf(page, path);
    expect(scripts.length).toBeGreaterThan(0);
    expect(scripts).not.toContain(VIEWER_MARK);
    expect(scripts).not.toContain("jsPDF");
  });
}

test("/preview loads them, after the page itself", async ({ page }) => {
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(JANSEN_CHECK), JSON.stringify(JANSEN_FOLDER)] as const,
  );
  const scripts = await scriptsOf(page, "/preview");
  await expect(page.getByTestId("showcase-page")).toBeVisible();
  expect(scripts).toContain(VIEWER_MARK);
  expect(scripts).toContain("jsPDF");
});
