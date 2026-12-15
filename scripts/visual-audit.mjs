// Visual audit of the funnel (docs/DESIGN_SYSTEM.md section 9).
//
// Screenshots every funnel screen at 1440×900 and 375×812 and checks:
//   1. landing pages: the H1, the call to action and the mockup above the fold;
//   2. nothing from section 4 (dark mode, gradients, glass, emojis, slow
//      animations);
//   3. at 375 px: no horizontal overflow, every button at least 44 px tall;
//   4. no banned string;
//   5. one currency and one water unit per market.
//
// It serves the production build (`npm run build` first) with `vite preview`,
// or audits --base <url>. Outside requests are aborted; verify-purchase is
// answered with an unlocked purchase so /success shows the unlocked screen.
//
//   node scripts/visual-audit.mjs [--base http://127.0.0.1:4317] [--out dir]
//
// Exits 1 when it finds a defect. The report is <out>/report.json.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");

const root = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const out = opt("--out", join(root, "visual-audit"));
mkdirSync(out, { recursive: true });

const BANNED = [
  "peace of mind",
  "before it's too late",
  "life can change in an instant",
  "preparedness made simple",
  "global instability",
  "thousands of households",
  "panic button",
  "encrypted vault",
  "safe triggers",
  "plan. secure. act.",
];

const MARKET = {
  nl: { currency: "€", others: ["£", "$"], unit: /litres?\b/i, otherUnit: /gallons?\b/i },
  uk: { currency: "£", others: ["€", "$"], unit: /litres?\b/i, otherUnit: /gallons?\b/i },
  us: { currency: "$", others: ["€", "£"], unit: /gallons?\b/i, otherUnit: /litres?\b/i },
};

const fixture = (() => {
  // The Jansen family's answers, as the funnel stores them (same as the e2e fixtures).
  const src = readFileSync(join(root, "e2e/visual-fixture.json"), "utf8");
  return JSON.parse(src);
})();

const SCREENS = [
  { path: "/", market: "nl", landing: true },
  { path: "/uk", market: "uk", landing: true },
  { path: "/us", market: "us", landing: true },
  { path: "/start", market: "nl" },
  { path: "/result", market: "nl", seed: "check" },
  { path: "/folder", market: "nl", seed: "folder" },
  { path: "/preview", market: "nl", seed: "folder" },
  { path: "/success?session_id=cs_test_visualaudit01", market: "nl", seed: "folder", unlocked: true },
  { path: "/continuity", market: "nl" },
  { path: "/continuity/waitlist", market: "nl" },
  { path: "/72-hour-kit-netherlands-english", market: "nl" },
];

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 812 },
];

async function serve() {
  const base = opt("--base", null);
  if (base) return { base, stop: () => {} };
  const port = 4300 + Math.floor(Math.random() * 500);
  const child = spawn("npx", ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, stdio: "ignore" });
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return { base: url, stop: () => child.kill() };
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill();
  throw new Error("vite preview did not start (run `npm run build` first)");
}

/** Runs in the page: every check that reads the DOM. */
function inspect({ landing, mobile }) {
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0;
  };
  const defects = [];
  const vh = window.innerHeight;

  if (landing) {
    const h1 = document.querySelector("main h1");
    if (!h1 || h1.getBoundingClientRect().bottom > vh) defects.push("H1 is not above the fold");
    const ctas = [...document.querySelectorAll("main a[href]")].filter((a) => visible(a) && getComputedStyle(a).backgroundColor !== "rgba(0, 0, 0, 0)");
    const first = ctas[0];
    if (!first || first.getBoundingClientRect().bottom > vh) defects.push("the call to action is not above the fold");
    const mock = [...document.querySelectorAll("main img")].find((img) => visible(img) && /Page 1 of the Red Folder/.test(img.alt));
    if (!mock || mock.getBoundingClientRect().top > vh - 40) defects.push("the mockup is not above the fold");
    const redInHero = ctas.filter((a) => a.getBoundingClientRect().top < vh).length;
    if (redInHero > 1) defects.push(`${redInHero} red calls to action in the first viewport (Von Restorff: one)`);
  }

  // Section 4.
  if (document.documentElement.classList.contains("dark")) defects.push("dark mode is on");
  for (const el of document.querySelectorAll("body *")) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el);
    if (/gradient\(/.test(s.backgroundImage) && !/mask/.test(s.backgroundImage)) {
      const colours = s.backgroundImage.match(/rgba?\([^)]*\)/g) ?? [];
      const bluish = colours.some((c) => {
        const [r, g, b] = c.match(/[\d.]+/g).map(Number);
        return b > r + 40 && b > g + 20;
      });
      if (bluish) defects.push(`purple or blue gradient on <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
    if (s.backgroundClip === "text" || s.webkitBackgroundClip === "text") defects.push("gradient text");
    if (s.backdropFilter && s.backdropFilter !== "none") defects.push(`glass effect (backdrop-filter) on <${el.tagName.toLowerCase()}>`);
    const ms = (list) => list.split(",").map((d) => parseFloat(d) * (d.trim().endsWith("ms") ? 1 : 1000));
    if (ms(s.transitionDuration).some((d) => d > 200)) defects.push(`transition longer than 200ms on <${el.tagName.toLowerCase()} class="${el.className}">`);
    if (s.animationName !== "none" && s.animationIterationCount !== "infinite" && ms(s.animationDuration).some((d) => d > 200)) {
      defects.push(`animation longer than 200ms on <${el.tagName.toLowerCase()} class="${el.className}">`);
    }
  }
  const text = document.body.innerText;
  if (/\p{Extended_Pictographic}/u.test(text.replace(/[©®™✓·—–]/g, ""))) defects.push("an emoji in the copy");

  if (mobile) {
    const over = document.documentElement.scrollWidth - window.innerWidth;
    if (over > 0) defects.push(`horizontal overflow of ${over}px`);
    for (const el of document.querySelectorAll("button, [role=button], input[type=submit], a.inline-flex")) {
      if (!visible(el)) continue;
      const h = el.getBoundingClientRect().height;
      if (h < 44) defects.push(`button "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 40)}" is ${Math.round(h)}px tall`);
    }
  }
  return { defects, text };
}

const { base, stop } = await serve();
// Same as playwright.config.ts: PW_CHANNEL=chrome uses an installed Chrome.
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const report = [];
let failed = 0;
try {
  for (const vp of VIEWPORTS) {
    for (const screen of SCREENS) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      await context.route((url) => !["127.0.0.1", "localhost"].includes(url.hostname), (route) => {
        if (route.request().url().includes("/functions/v1/verify-purchase")) {
          return route.fulfill({ json: { ok: true, purchaseId: "p-visual", market: screen.market, unlockToken: "V".repeat(43), receiptSent: true } });
        }
        return route.abort("blockedbyclient");
      });
      await context.addInitScript(
        ({ seed, fixture }) => {
          if (sessionStorage.getItem("visual-audit-seeded")) return;
          sessionStorage.setItem("visual-audit-seeded", "1");
          localStorage.clear();
          if (seed) localStorage.setItem("amiready.funnel.check.v1", JSON.stringify(fixture.check));
          if (seed === "folder") localStorage.setItem("amiready.funnel.folder.v1", JSON.stringify(fixture.folder));
        },
        { seed: screen.seed ?? null, fixture },
      );
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const response = await page.goto(base + screen.path, { waitUntil: "networkidle" });
      const name = `${vp.name}${screen.path.split("?")[0].replace(/\W+/g, "-") || "-root"}`;
      const notFound = (await page.getByRole("heading", { level: 1, name: "404" }).count()) > 0;
      if (screen.optional && notFound) {
        report.push({ screen: screen.path, viewport: vp.name, skipped: "not built yet" });
        await context.close();
        continue;
      }
      await page.waitForTimeout(400);
      await page.screenshot({ path: join(out, `${name}.png`) });
      // Load lazy images, then the full page.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 40));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(out, `${name}-full.png`), fullPage: true });
      const { defects, text } = await page.evaluate(inspect, { landing: !!screen.landing, mobile: vp.name === "mobile" });
      const lower = text.toLowerCase();
      for (const phrase of BANNED) if (lower.includes(phrase)) defects.push(`banned string "${phrase}"`);
      const m = MARKET[screen.market];
      for (const c of m.others) if (text.includes(c)) defects.push(`a second currency "${c}" on a ${screen.market} page`);
      if (m.otherUnit.test(text)) defects.push(`a second water unit on a ${screen.market} page`);
      if (!response?.ok()) defects.push(`HTTP ${response?.status()}`);
      if (notFound) defects.push("answers with the not-found page");
      for (const e of errors) defects.push(`page error: ${e}`);
      const unique = [...new Set(defects)];
      failed += unique.length;
      report.push({ screen: screen.path, viewport: vp.name, screenshot: `${name}.png`, defects: unique });
      await context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}

writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
for (const r of report) {
  const status = r.skipped ? `skipped (${r.skipped})` : r.defects.length ? `${r.defects.length} defect(s)` : "ok";
  console.log(`${r.viewport.padEnd(8)} ${r.screen.padEnd(44)} ${status}`);
  for (const d of r.defects ?? []) console.log(`           - ${d}`);
}
console.log(failed ? `\n${failed} defect(s). Screenshots in ${out}` : `\nNo defects. Screenshots in ${out}`);
process.exit(failed ? 1 : 0);
