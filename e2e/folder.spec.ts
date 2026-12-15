import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C6 (docs/BOARD_DECISIONS.md 3.3): the Red Folder builder.
// Sections are shown as "Section n/5", everything is kept in this browser,
// and no field is ever sent anywhere.

const CHECK = { country: "NL", adults: 2, children: 1, pets: ["none"], medication: true, home: "house" };

async function start(page: Page) {
  await page.addInitScript((check) => {
    if (!localStorage.getItem("amiready.funnel.check.v1")) localStorage.setItem("amiready.funnel.check.v1", check);
  }, JSON.stringify(CHECK));
}

/** Every request body and URL the page sends from now on. */
function recordTraffic(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (request) => seen.push(`${request.url()} ${request.postData() ?? ""}`));
  return seen;
}

const nextSection = (page: Page) => page.getByRole("button", { name: "Next section" });

test("sections 1 to 3: people, contacts and plans, kept after a reload and never sent", async ({ page }) => {
  await start(page);
  const traffic = recordTraffic(page);
  await page.goto("/folder");

  // 1. People: one block per household member from the check.
  await expect(page.getByText("Section 1/5")).toBeVisible();
  await expect(page.getByRole("heading", { name: "People" })).toBeVisible();
  await expect(page.getByRole("group", { name: /^Person \d$/ })).toHaveCount(3);
  const anna = page.getByRole("group", { name: "Person 1" });
  await anna.getByLabel("Full name").fill("Anna Jansen");
  await anna.getByLabel("Date of birth").fill("1984-03-02");
  await anna.getByLabel("Allergies").fill("Penicillin");
  await anna.getByLabel("Medication and dose").fill("Metformin 500 mg twice a day");
  await anna.getByLabel("Blood type").selectOption("A+");
  await nextSection(page).click();

  // 2. Contacts: three local, one out of area.
  await expect(page.getByText("Section 2/5")).toBeVisible();
  await expect(page.getByRole("group", { name: /^Local contact \d$/ })).toHaveCount(3);
  const away = page.getByRole("group", { name: "Out-of-area contact" });
  await away.getByLabel("Name").fill("Piet Jansen");
  await away.getByLabel("Phone").fill("+31 6 1234 5678");
  await nextSection(page).click();

  // 3. Plan A / Plan B, free text.
  await expect(page.getByText("Section 3/5")).toBeVisible();
  await page.getByRole("group", { name: "Plan B: leave" }).getByLabel("Where you go").fill("Oma's house in Zwolle");

  // A reload keeps the section and every answer.
  await page.reload();
  await expect(page.getByText("Section 3/5")).toBeVisible();
  await expect(page.getByRole("group", { name: "Plan B: leave" }).getByLabel("Where you go")).toHaveValue("Oma's house in Zwolle");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("group", { name: "Out-of-area contact" }).getByLabel("Phone")).toHaveValue("+31 6 1234 5678");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("group", { name: "Person 1" }).getByLabel("Medication and dose")).toHaveValue("Metformin 500 mg twice a day");
  await expect(page.getByRole("status")).toHaveText(/Saved on this device only/);

  // Nothing typed here went over the network.
  for (const typed of ["Anna Jansen", "Metformin", "Penicillin", "1234 5678", "Zwolle", "Piet"]) {
    expect(traffic.filter((line) => decodeURIComponent(line).includes(typed))).toEqual([]);
  }
});
