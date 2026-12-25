import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

// Third round (2026-12-25): /build, a second Dutch selling page on trial
// beside /, and /go, the one ad link that gives each visitor one of the two.
// The servers are stood in for.

const TOKEN = "T".repeat(43);
const json = (body: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(body) });

async function recordEvents(page: Page) {
  await page.addInitScript(() => {
    window.addEventListener("amiready:track", (e) => {
      const list = JSON.parse(sessionStorage.getItem("build.events") ?? "[]");
      list.push((e as CustomEvent).detail);
      sessionStorage.setItem("build.events", JSON.stringify(list));
    });
  });
}
const events = (page: Page): Promise<{ event: string; props: Record<string, string> }[]> =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("build.events") ?? "[]"));

const tap = (page: Page, name: string) => page.getByTestId("build-panel").getByRole("button", { name, exact: true }).click();
async function fourTaps(page: Page) {
  await tap(page, "2");
  await tap(page, "1");
  await tap(page, "Yes");
  await tap(page, "Dog");
}

test("four taps, the finished pages, the payment, then the same pages to print", async ({ page }) => {
  await recordEvents(page);
  await page.setViewportSize({ width: 375, height: 700 });
  const bodies: Record<string, unknown>[] = [];
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.url()} ${r.postData() ?? ""}`));
  await page.route("**/functions/v1/create-red-folder-checkout", (route) => {
    bodies.push(route.request().postDataJSON());
    return route.fulfill(json({ url: "https://checkout.stripe.com/c/pay/cs_test_build00000001" }));
  });
  await page.route("https://checkout.stripe.com/**", (route) => {
    const back = `${new URL(page.url()).origin}/success?session_id=cs_test_build00000001&m=nl`;
    return route.fulfill({ status: 200, contentType: "text/html", body: `<script>location.replace(${JSON.stringify(back)})</script>` });
  });
  const now = Date.now();
  await page.route("**/functions/v1/verify-purchase", (route) =>
    route.fulfill(
      json({
        ok: true, purchaseId: "p-build", market: "nl", unlockToken: TOKEN, receiptSent: true, canEdit: true,
        paidAt: new Date(now).toISOString(), editableUntil: new Date(now + 30 * 864e5).toISOString(),
      }),
    ),
  );

  await page.goto("/build?angle=hackers");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hackers lock the cloud. Not paper.");
  // The price is on the first screen, and the first question needs no scrolling.
  await expect(page.getByText(/print it for €29/)).toBeInViewport();
  await expect(page.getByRole("button", { name: "6+" })).toBeInViewport({ ratio: 1 });
  const live = page.getByTestId("live-page");
  await expect(live.locator("canvas")).toBeVisible({ timeout: 20_000 });
  await expect(live).toHaveAttribute("data-page", "04");
  const before = await live.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
  expect(await page.evaluate(() => localStorage.getItem("amiready.funnel.check.v1"))).toBeNull();

  const figures = page.getByTestId("build-figures");
  await expect(figures).toHaveText("18 litres18 meals€140 cash");
  await tap(page, "2");
  await expect(page.getByRole("heading", { name: "How many children?" })).toBeFocused();
  await tap(page, "1");
  await expect(figures).toHaveText("27 litres27 meals€170 cash");
  await expect.poll(() => live.locator("canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL())).not.toBe(before);
  await tap(page, "Yes");
  await tap(page, "Dog");

  await expect(page.getByRole("heading", { name: "Your Red Folder is set up." })).toBeFocused();
  await expect(page.getByTestId("build-summary")).toHaveText("14 pages for 2 adults, 1 child and a dog.");
  await expect(page.getByTestId("page-thumbs").getByRole("button")).toHaveCount(14);
  await expect(page.getByTestId("build-contents")).toContainText("A page for your children and pets");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.locator("#hero-cta").click();
  const sheet = page.getByRole("dialog", { name: "Your Red Folder" });
  await expect(sheet).toContainText("14 A4 pages for 2 adults, 1 child and a dog.");
  await sheet.getByRole("button", { name: "Pay €29 and download" }).click();

  // The same pages, blank, to print now.
  await expect(page.getByRole("heading", { name: "Payment received. Your Red Folder is unlocked." })).toBeVisible();
  const link = page.getByRole("link", { name: "Download the blank Red Folder (PDF)" });
  await expect(link).toBeVisible({ timeout: 20_000 });
  const [download] = await Promise.all([page.waitForEvent("download"), link.click()]);
  expect(readFileSync((await download.path())!).toString("latin1").match(/\/Type \/Page\b/g)).toHaveLength(14);

  expect(bodies).toHaveLength(1);
  expect(bodies[0]).toMatchObject({ market: "nl", amount: 29, currency: "EUR", consent: false, from: "builder" });
  // The four answers stay here: nothing sent names them, and no event carries them.
  expect(Object.keys(bodies[0]).sort()).toEqual(["amount", "attribution", "consent", "currency", "from", "market"]);
  expect(sent.filter((line) => /medication|"pets"|"adults"/.test(line.split(" ").slice(1).join(" ")))).toEqual([]);
  const seen = await events(page);
  for (const e of ["build_started", "build_done", "buy_opened"]) {
    expect(seen.filter((s) => s.event === e).map((s) => s.props), e).toEqual([{ market: "nl", angle: "hackers" }]);
  }
  expect(seen.find((s) => s.event === "buy_clicked")?.props).toEqual({ from: "builder", market: "nl", angle: "hackers" });
});

test("only the supply list is sharp: every other page keeps its lower part blurred", async ({ page }) => {
  await page.goto("/build");
  await fourTaps(page);
  const live = page.getByTestId("live-page");
  await expect(live.locator("canvas")).toBeVisible({ timeout: 20_000 });
  // Strong steps between neighbouring pixels in the lower half: many in sharp text, none in the blur.
  const edges = () =>
    live.locator("canvas").evaluate((c: HTMLCanvasElement) => {
      const y = Math.round(c.height * 0.5);
      const d = c.getContext("2d")!.getImageData(0, y, c.width, Math.round(c.height * 0.12)).data;
      let n = 0;
      for (let i = 4; i < d.length; i += 4) if (i % (c.width * 4) && Math.abs(d[i] - d[i - 4]) > 60) n++;
      return n;
    });
  const sharp = await edges();
  await page.getByRole("button", { name: "Page 3: Household & medical" }).click();
  await expect(live).toHaveAttribute("data-page", "01");
  await expect.poll(edges).toBeLessThan(sharp / 4);
});

test("back from Stripe without paying: the finished folder is still there, and one tap says why", async ({ page }) => {
  await page.goto("/build?angle=kit");
  await fourTaps(page);
  await expect(page.getByTestId("build-summary")).toContainText("2 adults, 1 child and a dog");
  await page.goto("/build?checkout=cancelled");
  await expect(page.getByRole("status").filter({ hasText: "Nothing was charged" })).toBeVisible();
  await expect(page.getByTestId("build-summary")).toContainText("2 adults, 1 child and a dog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your household's whole emergency plan, printed tonight.");
  await page.getByRole("button", { name: "The price" }).click();
  await expect(page.getByText(/^Thank you\./)).toBeFocused();
});

test("each answer can be changed on its own, and a second visit finds the folder as it was", async ({ page }) => {
  await recordEvents(page);
  await page.goto("/build");
  await fourTaps(page);
  const summary = page.getByTestId("build-summary");
  await tap(page, "Dog");
  await expect(page.getByRole("heading", { name: "Any pets?" })).toBeVisible();
  await tap(page, "None");
  await expect(summary).toHaveText(/pages for 2 adults and 1 child\.$/);
  await tap(page, "1 child");
  await tap(page, "Back");
  await tap(page, "1 child");
  await tap(page, "None");
  await expect(summary).toHaveText("13 pages for 2 adults.");
  await expect(page.getByTestId("build-contents")).not.toContainText("A page for your");
  await tap(page, "2 adults");
  await tap(page, "6+");
  await expect(page.getByText("Sized for 6.", { exact: false })).toBeVisible();
  expect((await events(page)).filter((e) => e.event === "build_done")).toHaveLength(1);
  await page.reload();
  await expect(summary).toContainText("6 adults");
});

test("if the page-drawing code cannot load, /build still asks, sums up and sells", async ({ page }) => {
  await page.route(/\/assets\/LivePages-.+\.js$/, (route) => route.abort());
  await page.goto("/build");
  await expect(page.getByText("Your browser can't draw the pages here.", { exact: false })).toBeVisible();
  await fourTaps(page);
  await expect(page.getByTestId("build-summary")).toHaveText("Every page for 2 adults, 1 child and a dog.");
  await page.getByRole("button", { name: "Print my folder: €29" }).first().click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Pay €29 and download" })).toBeVisible();
});

test("with a folder already started here, /build shows that household and says which folder prints", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("amiready.funnel.check.v1", JSON.stringify({ country: "NL", adults: 4, children: 0, pets: ["none"], medication: false, home: "house", hasGas: true, hasCar: false }));
    localStorage.setItem("amiready.funnel.folder.v1", JSON.stringify({ people: [{ name: "Anna" }] }));
  });
  await page.goto("/build");
  await expect(page.getByTestId("build-summary")).toContainText("for 4 adults.");
  await expect(page.getByText("That is the one you'll print.", { exact: false })).toBeVisible();
});

test("/build is out of search engines and the sitemap", async ({ page }) => {
  const text = async (path: string) => (await page.goto(path))!.text();
  expect(await text("/build")).toContain('content="noindex, follow"');
  expect(await text("/sitemap.xml")).not.toMatch(/\/(build|go)</);
});

test("/go sends each device to one of the two pages, keeps the ad's query, and remembers the page", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (r) => r.isNavigationRequest() && asked.push(r.url()));
  for (const [random, path] of [[0.2, "/"], [0.8, "/build"]] as const) {
    await page.goto("/privacy");
    await page.evaluate(() => localStorage.removeItem("amiready.split.v1"));
    await page.addInitScript((r) => {
      Math.random = () => r;
    }, random);
    const query = "?angle=parents&utm_source=ig&utm_campaign=x&fbclid=abc";
    await page.goto(`/go${query}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("If the phones go down, will your parents know what to do?");
    expect(new URL(page.url()).pathname).toBe(path);
    // The click id reached the page, which then takes it out of the address bar.
    expect(asked.some((url) => url.endsWith(`${path}${query}`)), path).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem("amiready.split.v1"))).toBe(path);
  }
  // A second ad click shows the same page, whatever the draw.
  await page.addInitScript(() => {
    Math.random = () => 0.1;
  });
  await page.goto("/go?angle=kit");
  await page.waitForURL(/angle=kit/);
  expect(new URL(page.url()).pathname).toBe("/build");
});
