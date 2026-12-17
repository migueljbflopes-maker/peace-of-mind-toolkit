import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { sharpness } from "./helpers/sharpness";

// C13 (launch spec, docs/DESIGN_SYSTEM.md): the market landing pages, the
// funnel's resume, skip and endowed-progress touches, and the ICE card shown
// unblurred on /preview.

const CHECK = { country: "NL", adults: 2, children: 0, pets: ["none"], medication: false, home: "house", hasGas: true, hasCar: false };
const FOLDER = {
  people: [{ name: "Anna de Boer", dateOfBirth: "1990-05-01", allergies: "Latex", medication: "Ventolin inhaler", bloodType: "B-" }],
  localContacts: [{}, {}, {}],
  outOfAreaContact: { name: "Kim Smit", phone: "06 5555 0000", relation: "Friend" },
  plans: { stay: { meetingPoint: "The church on the square", notes: "" }, leave: {} },
  documents: {},
  house: {},
};

for (const [path, eyebrow, proof, faqs] of [
  ["/", "The 72-hour booklet told you what to prepare. This is the part you fill in.", "english.denkvooruit.nl", 7],
  ["/uk", "Be Ready tells you what to prepare. This is the part you fill in.", "beready.campaign.gov.uk", 8],
  ["/us", "Ready.gov says make a plan. This is the plan, filled in for your family.", "ready.gov/kit", 7],
] as const) {
  test(`${path}: its own eyebrow and source, the contents (no fixed page count) and ${faqs} questions`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const main = page.locator("main");
    await expect(main.getByText(eyebrow)).toBeVisible();
    await expect(main.getByText(proof, { exact: false })).toBeVisible();
    await expect(main.getByText("Contents", { exact: true })).toBeVisible();
    await expect(main).not.toContainText(/\b8[- ]page|8 printable pages/);
    await expect(main.locator("ol").first().locator("li")).toHaveCount(8);
    await expect(main.locator("details")).toHaveCount(faqs);
    await expect(main.getByRole("list", { name: "The printed sections" }).locator("li")).toHaveCount(8);
  });
}

test("on a phone, the landing page fits 375 px with the call to action above the fold", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const cta = page.locator("main").getByRole("link", { name: "Start my Red Folder — free to fill" }).first();
  const box = (await cta.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(812);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test("a visitor with a folder on this device continues it instead of starting again", async ({ page }) => {
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
      localStorage.setItem("amiready.funnel.folder.section.v1", "2");
    },
    [JSON.stringify(CHECK), JSON.stringify(FOLDER)] as const,
  );
  await page.goto("/");
  const resume = page.locator("main").getByRole("link", { name: "Continue my Red Folder (section 3/5)" }).first();
  await expect(resume).toHaveAttribute("href", "/folder");
  await resume.click();
  await expect(page.getByText("Section 3/5", { exact: true })).toBeVisible();

  await page.goto("/result");
  await expect(page.getByRole("link", { name: /Continue my Red Folder \(section 3\/5\)/ })).toBeVisible();
  await expect(page.getByText("Already done: your household and your 72-hour list. 5 short sections left.")).toBeVisible();
});

test("/folder: skipping a section moves on, and Next stays on screen on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify(CHECK));
  await page.goto("/folder");
  await expect(page.getByText("Section 1/5", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next section" })).toBeInViewport();
  await page.getByRole("button", { name: "Skip — it prints as blank lines to fill in by hand" }).click();
  await expect(page.getByText("Section 2/5", { exact: true })).toBeVisible();
});

async function withPreviewAnswers(page: Page) {
  await page.addInitScript(
    ([check, folder]) => {
      localStorage.setItem("amiready.funnel.check.v1", check);
      localStorage.setItem("amiready.funnel.folder.v1", folder);
    },
    [JSON.stringify(CHECK), JSON.stringify(FOLDER)] as const,
  );
}

test("/preview shows the visitor's own ICE cards sharp, on the real cut-out page, and counts them", async ({ page }) => {
  await withPreviewAnswers(page);
  await page.goto("/preview");
  await page.getByRole("tab", { name: "ICE cards & door sign" }).click();
  await expect(page.getByText(/^B2 · Cut-out kit/)).toBeVisible();
  await expect(page.getByTestId("showcase-page").locator("canvas")).toBeVisible();
  // The first row of cards sits in the page's sharp top 45 % (the rest is blurred, e2e/preview-blur.spec.ts).
  await page.waitForTimeout(100);
  expect((await sharpness(page.getByTestId("showcase-page").locator("canvas"))).top).toBeGreaterThan(0.02);
  // The count is the PDF's own card outlines; the words on them are the PDF's own (src/funnel/pdf/preview.test.ts).
  await expect(page.getByRole("list", { name: "What your PDF includes" })).toContainText("3 cut-out ICE wallet cards");
});

test("/preview, where the pages cannot be painted, still shows page 1 and the visitor's own ICE card", async ({ page }) => {
  await withPreviewAnswers(page);
  await page.addInitScript(() => {
    // Canvas drawing blocked (as some privacy settings do): the viewer gives up and the HTML fallback shows.
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("/preview");
  const card = page.getByLabel("Your ICE card, from your answers");
  await expect(card).toContainText("Kim Smit");
  await expect(card).toContainText("06 5555 0000");
  await expect(card).toContainText("Anna: Latex, Ventolin inhaler");
  await expect(card).toContainText("112");
  await expect(page.getByText("Page 1, with your answers.")).toBeVisible();
});