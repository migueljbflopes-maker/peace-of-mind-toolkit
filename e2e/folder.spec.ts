import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Conversion sprint C6 (docs/BOARD_DECISIONS.md 3.3): the Red Folder builder.
// Sections are shown as "Section n/5", everything is kept in this browser,
// and no field is ever sent anywhere.

const CHECK = { country: "NL", adults: 2, children: 1, pets: ["none"], medication: true, home: "house", hasGas: true, hasCar: false };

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
  await anna.getByRole("radio", { name: "A+" }).click();
  await expect(anna.getByRole("radio", { name: "A+" })).toHaveAttribute("aria-checked", "true");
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

test("sections 4 and 5, then the folder goes on to the preview", async ({ page }) => {
  await start(page);
  const traffic = recordTraffic(page);
  await page.addInitScript(() => localStorage.setItem("amiready.funnel.folder.section.v1", "3"));
  await page.goto("/folder");

  await expect(page.getByText("Section 4/5")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Documents" })).toBeVisible();
  await page.getByLabel("Where the originals are").fill("Grey box, top shelf of the wardrobe");
  await page.getByLabel("What to copy and keep in the folder").fill("Passports, insurance cards");
  await nextSection(page).click();

  await expect(page.getByText("Section 5/5")).toBeVisible();
  await expect(page.getByRole("heading", { name: "House" })).toBeVisible();
  await page.getByLabel("Water shut-off").fill("Under the stairs, blue tap");
  await page.getByLabel("Gas shut-off").fill("By the meter");
  await page.getByLabel("Fuse box").fill("Hall cupboard");
  await page.getByLabel("Notes").fill("Spare key at number 12");
  await expect(nextSection(page)).toHaveCount(0);

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("amiready.funnel.folder.v1") ?? "{}"));
  expect(stored.documents).toEqual({ originalsLocation: "Grey box, top shelf of the wardrobe", copies: "Passports, insurance cards" });
  expect(stored.house).toEqual({ water: "Under the stairs, blue tap", gas: "By the meter", fuseBox: "Hall cupboard", notes: "Spare key at number 12" });

  await page.getByRole("button", { name: "Preview my Red Folder" }).click();
  await expect(page).toHaveURL(/\/preview$/);
  await expect(page.getByText("Page not found")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Your Red Folder is ready." })).toBeVisible();

  for (const typed of ["wardrobe", "blue tap", "number 12", "Hall cupboard"]) {
    expect(traffic.filter((line) => decodeURIComponent(line).includes(typed))).toEqual([]);
  }
});

test("with no network after a first visit, the builder opens, saves and survives a reload", async ({ page, context }) => {
  await start(page);
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker?.ready.then(() => undefined));

  await context.setOffline(true);
  const offline = await context.newPage();
  const errors: string[] = [];
  offline.on("pageerror", (e) => errors.push(e.message));
  await offline.goto("/folder");
  await expect(offline.getByText("Section 1/5")).toBeVisible({ timeout: 5000 });
  await offline.getByRole("group", { name: "Person 1" }).getByLabel("Full name").fill("Anna Jansen");
  await expect(offline.getByRole("status")).toHaveText(/Saved on this device only/);

  await offline.reload();
  await expect(offline.getByRole("group", { name: "Person 1" }).getByLabel("Full name")).toHaveValue("Anna Jansen");
  expect(errors).toEqual([]);
});

test("Red Folder v2 optional blocks: support needs, pets and neighbours, kept on this device only", async ({ page }) => {
  await page.addInitScript((check) => localStorage.setItem("amiready.funnel.check.v1", check), JSON.stringify({ ...CHECK, pets: ["dog"] }));
  const traffic = recordTraffic(page);
  await page.goto("/folder");

  const person = page.getByRole("group", { name: "Person 1" });
  await person.getByRole("checkbox", { name: "Mobility" }).click();
  await expect(person.getByRole("checkbox", { name: "Mobility" })).toHaveAttribute("aria-checked", "true");
  const pets = page.getByRole("group", { name: "Your pets (optional)" });
  await expect(pets.getByText("Optional. Stays on this device.", { exact: false })).toBeVisible();
  await expect(pets.getByLabel("Animal 1")).toHaveValue("Dog");
  await pets.getByLabel("Name 1").fill("Bram");
  await nextSection(page).click();

  const neighbours = page.getByRole("group", { name: "Neighbours (optional)" });
  await neighbours.getByLabel("Who we check on 1: name").fill("Ingrid de Vries");

  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("amiready.funnel.folder.v1") ?? "null"));
  expect(stored.people[0].needs).toEqual(["mobility"]);
  expect(stored.pets).toEqual([{ name: "Bram", species: "Dog" }]);
  expect(stored.neighbours.weCheckOn[0].name).toBe("Ingrid de Vries");
  for (const t of traffic) expect(t).not.toMatch(/Bram|Ingrid|mobility/);
});
