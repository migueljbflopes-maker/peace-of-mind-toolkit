# BOARD_DECISIONS.md — v1.1 "Red Folder" (Conversion Sprint)

> Source: Board meetings #1 and #2, 2026-12-15 (rev. 2.2: rev. 2.1 wording fixes + the old-webhook isolation rule in 3.5, both from the owner). Scope: **subtraction + funnel only. No new features.**
> Everything removed from the UI is hidden behind a feature flag, **not deleted**.

## 0. Ground rules for this change set
- Do not refactor architecture (Lovable + Supabase stays as-is).
- Do not delete modules. Hide them behind flags in one config file.
- Single language: **EN**. Hide the language switcher.
- **Privacy rule (rev. 2):** builder answers and the generated PDF never leave the browser. The server stores only email, Stripe receipt/session and the waitlist/survey answers.
- Every change below must ship with its analytics event (section 6) wired and verified.
- If any item would take more than 1 day, stop and flag it. Don't expand scope.

## 1. Feature flags
Create `src/config/flags.ts` (or the existing equivalent):

```ts
export const FLAGS = {
  panicButton: false,
  vault: false,            // document upload / encrypted vault UI
  safeTriggers: false,     // incl. "consult experts"
  cloudBackup: false,      // Backup & Restore / sync
  aiExitRoutes: false,     // Plan A/B AI assistance
  libraryInNav: false,     // keep /library routes live for SEO, hide from nav
  languageSwitcher: false, // force EN
  riskCheckFull: false,    // false = 6-question version
};
```
Gate every route, nav item, pricing line, CTA and copy block that references these modules.

## 2. UI removals and fixes
- [ ] Hero: remove the "Set up Panic Button" button. Keep **one** CTA.
- [ ] Nav: show only Logo · "How it works" (anchor) · "Pricing" (anchor) · "Start my Red Folder" (button). Remove "Features", "Preparação", "Entrar", "Desbloquear Premium", and the language selector.
- [ ] Fix the i18n leak: no PT strings while locale = EN.
- [ ] Risk check: fix the duplicated label "Postal code (optional)(optional)".
- [ ] Risk check: remove city and postal code. Keep **country** only.
- [ ] Remove the "Join thousands of households" claim unless backed by a real count ≥1000 in the DB.
- [ ] `/pricing`: remove Vault, Panic Button, Backup & Restore, "AI-assisted" lines. Replace with the Red Folder contents (section 4).
- [ ] Footer "Tools": keep only "72-hour supply list" (→ check). Hide Risk Calculator, Supplies Planner and Library as separate entries.
- [ ] Replace the hero background photo with the PDF mockup (6 pages, fictional "Jansen family" data).

## 3. Funnel (new order)
```
/            Landing, single CTA "Start my Red Folder — free to fill"
/start       Household check: 6 questions, 1 per screen, progress "n/6"
/result      Free result: 72h supply list sized to the household + 3 gaps
/folder      Red Folder builder: 5 sections, autosave to local storage
/preview     Page 1 rendered with real data; pages 2–6 blurred + "PREVIEW" watermark
→ Stripe     Checkout, €29, email required
/success     Verify the session server-side → unlock → PDF generated and downloaded in the browser
             + email with receipt and unlock link only (never the PDF)
```

### 3.1 Household check (`/start`): exactly 8 questions
1. Country (select; default NL)
2. Adults (number)
3. Children (number)
4. Pets (none / dog / cat / other)
5. Does anyone depend on medication or a powered medical device? (yes/no)
6. Home type (apartment / house)
7. Is there gas in your home? (yes/no)
8. Does your household have a car? (yes/no)

Questions 7 and 8: owner decision of 2026-12-16 (Red Folder v2,
`docs/red-folder-v2-plan.md` V1-3). They switch the gas and car lines of the
PDF on or off. A check saved with only questions 1 to 6 still builds the PDF
after purchase, with the gas and car lines printed.

Reuse the existing risk-check components. Set `riskCheckFull=false` to skip the other 8 steps.

### 3.2 Result (`/result`): free
- Supply list computed from the answers (reuse the existing checklist/supplies logic). Use 3 L water per person per day × 3 days and 3 meals per person per day × 3 days, plus pet and medication lines. Cite the Dutch "Denk Vooruit" / EU 72h guidance as the source. Don't invent numbers that aren't in the guidance.
- Show 3 "gaps" from the answers (e.g. "No out-of-area contact yet", "No meeting point yet", "Medication list missing").
- Primary CTA: "Fill in your Red Folder (10 min)".
- Secondary, optional: "Email me this supply list" (email field → Supabase `leads` table: email, country, household_size, created_at).

### 3.3 Builder (`/folder`): 5 sections, mapped from existing modules
1. People: name, DOB, allergies, medication + dose, blood type (existing Readiness/contacts)
2. Contacts: 3 local + 1 out-of-area (existing contacts)
3. Plan A (stay) / Plan B (leave): meeting point, destination, as **free text** (existing Plan A/B, AI off)
4. Documents: where the originals are, what to copy (existing checklist items)
5. House: water shut-off, gas, fuse box, notes

Autosave locally (localStorage/IndexedDB). No account required. Show "Section n/5".

**Blocking check (rev. 2):** audit whether the builder/readiness modules currently write to Supabase. If they do, switch them to local storage before publishing any privacy copy. No builder field may be sent to the server.

**Document copies (owner decision of 2026-12-17, an exception to "no new features").**
Section 4 keeps its two fields and gains an optional document catalog: title,
where the original is kept, expiry month, and an optional photo per entry, at
most 8 photos per folder. Photos are resized on the device (1200 px, JPEG,
no EXIF), one at a time, and kept in this browser's IndexedDB only: never in
local storage, never in the backup file, never sent. With photos, the PDF
ends with an appendix of two copies per page, numbered on its own
(`APPENDIX n / m · DOCUMENT COPIES`); `PAGE NN / TT` and `BONUS n / m` do not
change. Without photos the PDF keeps today's pages. `/preview` shows the
appendix pages with the photo blurred and `DOCUMENT COPY · CLEAN IN PAID PDF`
across each frame. No "clear folder" button is added; "Remove all photos from
this device" and the clean-up of orphaned photos do that job. Plan:
thread "Anexar cópias de documentos ao PDF", 2026-12-17.

### 3.4 Preview + paywall (`/preview`)
- Render the existing PDF generator output. Show page 1 in full. Show pages 2–6 with CSS blur + "PREVIEW" watermark.
- Copy: "Your Red Folder is ready. Download the clean, printable PDF for €29 — once."
- Button → Stripe Checkout Session (mode `payment`, €29, `customer_email` collected, `success_url=/success?session_id={CHECKOUT_SESSION_ID}`).
- Guarantee line: "14-day refund, no questions."
- **Fallback if this takes >1 day:** static generic preview image and the same flow.

### 3.5 Success (`/success`) — rev. 2
- Verify the Checkout Session server-side (Supabase edge function) before unlocking. Never unlock from a client-only query param.
- Store `{email, stripe_session_id, paid_at, unlock_token}` in a `purchases` table. Nothing else.
- **Old webhook isolation (owner rule, 2026-12-15).** The €29 Checkout Session is created with `metadata: { funnel: 'red_folder_v1_1' }`. `supabase/functions/stripe-webhook` (and any other legacy purchase function it reaches) must return 200 and do nothing for an event whose session or payment intent carries that metadata: no Supabase Auth user, no `premium_entitlements`, no welcome or drip email. Only `verify-purchase` and `red-folder-webhook` handle those purchases (the webhook delivers when the buyer never reaches `/success`; both share `_shared/fulfillRedFolder.ts`, one row and one receipt per session). A test covers it before C10 ships.
- Generate the PDF **in the browser** and download it. **Do NOT email the PDF.**
- Email = receipt + unlock link `/unlock?token=…` (signed token, tied to the Stripe session) to re-download on any device. Email copy: "Your answers stay on the device where you typed them. Use this link to unlock the download on another device; you'll need to fill it in there."
- Below the download button, two one-click survey questions (store in `survey_answers`: purchase_id, question, answer):
  1. `Want to merge your scanned passports, deeds and insurance policies into this PDF — offline, in your browser?` [Yes, I'd use this] [No]
  2. `Would you pay €49/year for a yearly review reminder and a trusted-contact notice if you stop responding for months?` [Yes] [No]
- No affiliate links here yet (post-GO only).

### 3.6 `/continuity` — Offer B smoke test (rev. 2, fake door, NO backend)
- Standalone landing, not linked from main nav. Linked only from the footer and used in organic posts.
- H1: `If something happens to you, would your family know where everything is?`
- Sub: `A yearly check that your Red Folder is current, and a notice to the people you choose if you stop responding for months. Your documents stay with you, not on our servers.`
- 3 bullets: yearly review reminder · notice to up to 3 trusted contacts after a multi-step confirmation (reminders + a verifier who can stop it) · we send only a short message you write, never your documents.
- Mandatory disclaimer: `Not a will or legal estate planning.` Banned words: `guarantee`, `peace of mind`, and `estate planning`. The only allowed occurrence of `estate planning` is inside this mandatory disclaimer.
- CTA: `Reserve founder price — €49/year` → `/continuity/waitlist`: `Not live yet. Leave your email and we'll tell you when it is. No charge.` (email field → `waitlist` table: email, source='continuity', created_at).
- No Stripe, no scheduler, no notification code.

### 3.7 `/72-hour-kit-netherlands-english` (rev. 2, content page)
- English summary of the official Dutch 72-hour checklist, with links to english.denkvooruit.nl as the source.
- One CTA only: `Get this list sized for your household` → `/start`. No affiliate links.

## 4. Pricing
- Single product: **Red Folder, €29 one-time.** Remove €49 everywhere.
- Price lives in one config constant + one Stripe Price ID so it can switch to €39 in week 2 without a code change.
- Pricing block contents: the 6 PDF pages (People · Contacts · Plan A/B · 72h supply list · Documents · House instructions) + "Works offline · No account · No subscription · 14-day refund".
- Owner update 2026-12-15 (C9d, C13): the pack is 8 printable pages, the 6-page Red Folder plus 2 bonus sheets (fridge sheet; 3 ICE cards, EVACUATED door sign and spine label). The landing copy, contents index and 7-question FAQ follow `/mnt/project-files/launch/01_C13_LANDING_CRO_SPEC.md`, implemented in `src/funnel/landing/` and `src/funnel/copy/en.ts`.

## 5. Landing page copy (EN, final)
Use the copy in `REUNIAO_01_BOARD.md` §2 verbatim, with the rev. 2 FAQ changes below. Section order:
Hero → Problem → How it works (3 steps) → "This is what you get" (6-page gallery) → Price → FAQ (6) → Final CTA.

Banned strings (grep and remove): `peace of mind`, `Before It's Too Late`, `Life can change in an instant`, `Preparedness made simple`, `global instability`, `thousands of households`, `Panic Button`, `Encrypted Vault`, `Safe Triggers`.

**FAQ changes (rev. 2):**
- `Where is my data stored?` → `Your answers and your PDF are created and kept on this device. We only store your email and payment receipt. Switch off Wi-Fi after the page loads if you want to check.`
- `Do I need an account?` → `No. After payment you download the PDF here, and we email you a link to unlock the download on another device.`
- `Can I use it on another device?` → `Yes, with the unlock link, but you'll fill it in again there. Your answers never travel between devices. That's the point.`

**PDF content addition (rev. 2):** add a page or section `Set up your phone's built-in emergency SOS (2 minutes)` with steps for iPhone (Emergency SOS / Medical ID) and Android (Emergency SOS / Emergency sharing). Content only.

## 6. Analytics (required before any ad spend)
Fire these events (Plausible or GA4) with UTM pass-through:
| Event | When |
|---|---|
| `landing_view` | / loaded |
| `check_started` | /start question 1 shown |
| `check_completed` | /result shown |
| `builder_section_completed` | each section, prop `n` = 1..5 |
| `preview_viewed` | /preview shown |
| `checkout_started` | Stripe redirect |
| `purchase` | /success verified, prop `value=29` |
| `survey_answered` | /success, props `q`=compiler/continuity, `a`=yes/no |
| `continuity_view` | /continuity loaded |
| `continuity_reserve_click` | Reserve CTA clicked |
| `waitlist_join` | waitlist email submitted |

Also set up Google Ads conversion on `purchase`.

## 7. Acceptance checklist
- [ ] Landing has 1 CTA, 0 banned strings, PDF mockup visible above the fold on desktop and mobile.
- [ ] No hidden module reachable from nav, pricing or footer.
- [ ] Check = 6 screens. Result visible without email.
- [ ] Builder works offline after first load (PWA) and survives a reload.
- [ ] Unpaid user can't get the clean PDF (server-verified unlock).
- [ ] Network tab during the builder and PDF generation shows zero requests carrying builder fields.
- [ ] Purchase email contains no PDF and no personal data, only the receipt + unlock link.
- [ ] /continuity has no payment path; the waitlist works.
- [ ] Test purchase in Stripe test mode end-to-end, then one live €29 purchase + refund.
- [ ] All 11 events (section 6) visible in analytics from a test run.
- [ ] Lighthouse mobile performance ≥ 80 on `/`.

## 7b. Board #3 (2026-12-24): pay first on the Dutch landing

Miguel asked for a deep change of offer: 536 landing visitors, 12 starts, no
real sale. For `/` only; `/uk` and `/us` keep the build-first page.

- **The landing shows the price and sells.** This replaces "no price on the
  landing" (2026-12-16) for `/`. €29 once, the same Stripe Price.
- **Value before the form:** adults and children in the hero give the 72-hour
  water, meals and cash. The full list opens in place, free, with no email.
- **Pay first, fill in later or by pen.** `/success` and `/unlock` offer the
  blank PDF when the device has no answers. Filling in first stays free.
- **14-day refund, no reason needed,** in every market, on top of the statutory
  waiver. (The consent box was removed on 2026-12-25, see below.)
- **One purchase covers two homes.**
- **Printed version:** a click counter only (`printed_interest`), planned €59,
  said to be not on sale. Nothing is built or charged.
- Not chosen: a subscription, €19, an upsell.
- Main metric: `list_opened`, then `buy_clicked` and `checkout_started`, of
  visitors from Facebook and Instagram feeds (not Audience Network).

### Second round (2026-12-25): "muito mais agressivo"

Miguel asked for more in features, landing pages, calls to action and
conversion. Still true facts only: no countdown, no invented buyers, no popup.

- **Two Dutch sheets in the Netherlands PDF**, included in the €29: alerts & 112
  in Dutch, and the 72-hour list by shop. The Dutch waits for a native review
  (`src/funnel/pdf/i18n/nlSheets.ts`).
- **No consent box and no "Not for you?" line at the payment, in any market**
  (Miguel, 2026-12-25, later the same day: first NL, then UK and US). This
  replaces the line about the consent box above. Every buyer keeps 14 days to
  cancel; the payment links to it, and Terms, Stripe's page and the receipt say
  so. The online withdrawal form EU law asks for was built and set aside at his
  request (#44).
- **The hero sells.** Its red button opens the payment panel; the free check is
  the second choice. The same panel opens from every other buy button.
- **"What is your home missing tonight?"** replaces the plain list. Ticks are
  not stored or sent. Someone with all five on paper is told they may not
  need the folder.
- **One hero and first section per ad:** `hackers`, `blackout`, `fridge`, `kit`,
  `gov`, and new `alert` and `parents`.
- **Comparison with the free government plan,** from its PDF as read on
  2026-12-25. Check it again when that PDF changes.
- **The next siren test** is a real date, worked out from the official rule.
- **After leaving Stripe:** one tap on why (`cancel_reason`).
- Main metric: `buy_opened`, then `checkout_started`.

### Third round (2026-12-25): a different funnel, on trial

Miguel: "temos de ser mais arrojados, converter. No limite pode ser necessario
ter um funil diferente". Three board agents (strategy, buyer, finance) picked
the same one independently.

- **`/build` (NL only, noindex):** the product builds itself in front of the
  visitor. No start button, no typing, no email. Four taps redraw a real page;
  then every page, the price and the payment panel. `/` stays as it is.
- **One exception to the 2026-12-17 blur:** the supply list is shown sharp on
  `/build`. Its content is already free on `/`. Every other page keeps the blur.
- **`/go` splits the ads' visitors 50/50** between `/` and `/build` and
  remembers the page on the device (`public/go.html`). Ads link to
  `/go?angle=...` with their UTM parameters.
- **What decides:** visitors who reach Stripe, by page (`checkout_started` in
  Plausible, `page` in the Stripe metadata). A lead of 4 or more decides. Zero
  sales in about 170 real visitors stops cold ads at €29, whichever page led.
  EUR 150 of traffic cannot prove which page sells more.
- **Reading it:** count unique visitors with the campaign's UTM on both pages (`/`
  also gets organic visits). Someone who fills the folder in first pays on
  `/preview`, which counts for neither page. `offer_viewed` is not comparable.
- Not chosen: a score quiz, a free printable with emails (the fallback if this
  fails), a cheaper product, a printed pre-order.

## 8. Out of scope
**Smoke test only (measure, don't build):** client-side PDF compiler · Offer B subscription · Dead Man's Switch / inactivity sender · expiry radar.

**Deferred until GO:** affiliate links (only on /success, inside the PDF, SEO guides; never above the paywall) · SEO guide section · €39 price test.

**Killed:** Panic Button (flag stays off; remove the code after 2027-01-18) · Safe Triggers / "consult experts" · cloud sync of personal data · AI exit routes · paid pre-sale of Offer B · accounts · new languages · architecture migration.

## 9. Timeline (rev. 2)
| Dates | What |
|---|---|
| 15–23 Dec | Build everything in this file |
| 24–27 Dec | Freeze, bug fixes only |
| 28 Dec – 3 Jan | Organic soft launch; verify all events with real users |
| 4–17 Jan 2027 | Paid test, Offer A only, €150. Offer B smoke test on organic traffic + /success survey |
| 18 Jan 2027 | Board #3: GO / ITERATE / KILL |

GO thresholds: Offer A landing→purchase ≥ 2 % and CAC ≤ €29. Offer B: ≥ 8 % reserve clicks on ≥ 150 /continuity visits, or ≥ 25 % "Yes" on the continuity survey question.
