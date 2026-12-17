import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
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
    // Document copies (2026-12-17): the catalog, the photo store and its copy stay on /folder.
    for (const mark of ["amiready-photos", "Resizing on this device", "Remove all photos from this device", "printable document copies"]) {
      expect(scripts, mark).not.toContain(mark);
    }
  });
}

test("/preview loads them, after the page itself, and sends none of the answers anywhere", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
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
  for (const answer of ["Jansen", "Lindengracht", "Penicillin", "Levothyroxine", "Bram", "Marloes"]) {
    expect(sent.filter((line) => line.includes(answer)), answer).toEqual([]);
  }
});

// The landing's initial script, gzipped as below, on main before the showcase
// (e1dabe4, 2026-12-16: 146,695 bytes). The showcase may add its copy to it
// (it lives in src/funnel/copy/en.ts), never more than 1 KB.
const LANDING_ENTRY_BEFORE = 146_695;

test("the landing's initial script grew by less than 1 KB gzipped", () => {
  const assets = join(process.cwd(), "dist/assets");
  const html = readFileSync(join(process.cwd(), "dist/index.html"), "utf8");
  const entry = html.match(/<script type="module"[^>]*src="\/assets\/([^"]+\.js)"/)![1];
  expect(readdirSync(assets)).toContain(entry);
  const size = gzipSync(readFileSync(join(assets, entry))).length;
  expect(size - LANDING_ENTRY_BEFORE).toBeLessThan(1024);
});
