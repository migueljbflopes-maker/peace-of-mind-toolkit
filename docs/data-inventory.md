# Data inventory

What reaches our servers (Supabase, Stripe, Resend, analytics), and why.
`CLAUDE.md` requires every piece of sensitive data stored in plaintext on the
server to be listed here with its justification. A change that sends anything
not listed here is wrong until this file is updated in the same commit and
the privacy-reviewer has passed it.

Last reviewed: 2026-12-16 (C15e: banner angle). First written in the Phase A audit (`docs/PHASE_A_AUDIT.md` section 2).

## 1. Red Folder funnel (v1.1, conversion sprint)

Rule from `docs/BOARD_DECISIONS.md`: the household check answers, the Red
Folder builder fields and the generated PDF never leave the browser. They
live in the browser's local storage on the device where they were typed.

| Data | Where | Why | Sensitive? |
|---|---|---|---|
| Email, country, household size (number), created_at, emailed_at | `leads` table, written by `send-supply-list` | Optional "Email me this supply list" on `/result`; the user types the email. Kept up to 12 months, deleted straight away on request to welcome@am-i-ready.com (purged by hand; no automatic job yet) | Email only |
| Email, household size, market (no other answer) | `send-supply-list` → Resend | The generic list for that household size, in the market's units; at most one email per address a day | Email only |
| Email, Stripe Checkout Session id, paid_at, unlock token, market, receipt_sent_at | `purchases` table, written by `verify-purchase` or `red-folder-webhook` (same row, same data) | Server-verified unlock, the re-download link, and sending the receipt once. Kept as long as tax law requires sales records (7 years in NL) and for support | Email only |
| Market, price shown (amount, currency) | `create-red-folder-checkout`; market also in the Checkout Session metadata | Charge the market's Stripe Price, and refuse if it differs from the price shown | No |
| Immediate-delivery consent (a yes, no personal data) | `create-red-folder-checkout`; kept as `digital_consent` in the Checkout Session metadata | Proof that the buyer asked for immediate delivery and acknowledged the end of the 14-day withdrawal right (EU Consumer Rights Directive art. 16(m)) | No |
| Purchase id, question key, yes/no | `survey_answers` table | Two one-click questions on `/success`. Linked to the buyer's email through `purchase_id`; kept with the purchase (cascade delete) | No |
| Email, source, created_at | `waitlist` table | `/continuity/waitlist` (Offer B fake door). No client can read or delete it; kept up to 12 months; the owner deletes an address straight away on request to welcome@am-i-ready.com (no automatic deletion job yet: the owner purges rows older than 12 months by hand) | Email only |
| Page path, referrer (raw `document.referrer`), user agent, random tab session id, user_id for signed-in legacy accounts | `page_views` table, written by `hooks/usePageTracking.ts` on every route for every visitor | Page usage (legitimate interest). Kept up to 12 months, purged by hand (no automatic job yet) | No answers, no email |
| Email, card and billing details | Stripe | Payment; we never see the card | Held by Stripe |
| Email address, receipt, unlock link (no PDF, no answers) | Resend | Purchase email | Email only |
| Page path (query and hash removed except UTM), referrer (another site's origin only; none for our own pages), event name, UTM parameters, market, banner angle when the visit came with `?angle=` (one of `gov`, `fridge`, `blackout`, `kit`; C15e), and per event only: section number and, when the visitor used "Skip", `skipped: "true"` (`builder_section_completed`; it says a section was left to fill in by hand, never what was in it), question key and yes/no (`survey_answered`), price paid (`purchase`), the guide's slug (`guide_cta_click`, the one button of an organic guide; S2.11); Plausible's automatic engagement events add scroll depth and time on page. No cookies, no answers. IP address and user agent reach Plausible with each request and are used to count unique visitors, not stored | Plausible, only when the build sets `VITE_PLAUSIBLE_DOMAIN` | Funnel measurement (11 events) and the guides' call to action (1 event) | No |
| Conversion value and currency on `purchase`, the page path without query (no referrer, no automatic page views), plus what the Google tag collects itself on every page once loaded (a Google advertising cookie, IP address, browser details, ad click id) | Google Ads, only when the build sets `VITE_GOOGLE_ADS_CONVERSION` **and** the visitor accepted the cookie banner (`amiready.consent.ads.v1` in local storage) | Which ad brought a buyer | No answer from the funnel; the cookie is why consent is asked |

Nothing else from the funnel may be sent. In particular: no builder field, no
city or postal code, no names, dates of birth, medication, contacts, plan
text, document locations, house instructions or home address (the optional
builder field added in C9b stays in local storage and is printed on page 1
only).

The optional 4-digit postcode (Red Folder v2, V2-3, Netherlands only) is
kept with the rest of the folder in local storage. It is looked up on the
device in `src/funnel/data/nl/regions.json`, which ships inside the PDF
code, to print the safety region and its calamity broadcaster. It never
appears in a URL, a `track()` event, a log or a request. The PC4 table in
that file is built from CBS open data (postcode-huisnummer file of
1 August 2025 and Gebieden in Nederland), bundled at build time; the app
makes no network call to look a postcode up.

After a verified purchase, this browser's local storage keeps
`amiready.funnel.unlock.v1` (the unlock token, the purchase id and the
market) so `/preview` and a reload of `/success` can offer the download
again; the token is re-checked with `verify-purchase` before every offer.
`amiready.funnel.survey.v1` remembers which of the two `/success` questions
were answered. `amiready.funnel.paid.v1` (feedback of 2026-12-16) keeps the
Checkout Session id, the payment date and `editableUntil` (payment + 30
days), as `verify-purchase` returned them, so `/folder` and `/preview` offer
free edits and re-downloads inside that window, also offline; it holds
nothing else about the payment. None of them holds an answer from the folder.

The "Save local backup (.json)" link on `/success` builds a file of the folder
and the household check in the browser, which the visitor saves themselves;
"Restore backup (.json)" on `/folder` reads such a file in the browser. Neither
makes a network request, and the file holds no purchase data.

Document photos (owner decision of 2026-12-17): in section 05 of `/folder`
the visitor may attach up to 8 photos of documents. Each is resized in the
browser (1200 px, JPEG, re-encoded on a canvas so no EXIF or location is
kept) and stored with a 320 px thumbnail in this browser's IndexedDB
(`amiready-photos`), keyed by the catalog entry's id. The catalog's text
(title, where the original is kept, expiry month, photo size and rotation)
is kept with the folder in local storage. Photos never leave the browser:
no upload, no analytics, and the backup file carries the catalog text only.
"Remove all photos from this device" deletes them; photos no entry names
are deleted when `/folder` opens or a backup is restored. The paid PDF,
made on the device, embeds the photos in its appendix; `/preview` paints only
a 16 px-wide blurred version of each thumbnail.

The market (`nl`, `uk` or `us`) is kept in the browser tab's session storage
(`amiready.funnel.market.v1`) so the funnel keeps the price and units the
visitor arrived with. It names a market, not the visitor. From C10 it is
sent to Stripe as Checkout metadata, to `send-supply-list` for the units
of the emailed list (not stored), and from C12 as a Plausible event
property; it is not sensitive.

UTM parameters from the landing URL are kept in the tab's session storage
(`amiready.analytics.utm.v1`) so later funnel events keep their campaign.
The banner angle (`?angle=`, one of four fixed values) is kept the same
way (`amiready.analytics.angle.v1`, C15e); any other value is ignored.
A Stripe session id or an unlock token in the URL is never sent to
Plausible or Google: both get the page path without its query, Plausible
gets no same-site referrer, and gtag runs with `send_page_view: false`
and a cleaned `page_location` (`src/analytics/`). UTM values that contain
an `@` are dropped.

## 2. Legacy app (account-based, behind flags during the sprint)

State found in the Phase A audit. These paths only run for signed-in users;
the v1.1 funnel has no accounts, so new users never reach them.

| Data | Where | Plaintext? | Code |
|---|---|---|---|
| Risk check answers, country, city, score, AI insights | `risk_assessments` | **Yes** | `hooks/useDraftRecovery.ts`, `components/riskWizard/PremiumRiskResults.tsx`, `pages/premium/RiskAssessment.tsx` |
| Risk check answers sent to an AI provider | `generate-risk-insights` | **Yes** | `PremiumRiskResults.tsx` |
| Supplies planner answers and checked items | `supplies_plans` | **Yes** | `pages/SuppliesPlanner.tsx`, `hooks/useDraftRecovery.ts` |
| Vault sections | `vault_items` | No (ciphertext, only in `device-cloud` mode) | `hooks/useVaultSync.ts` |
| Plans A/B | `plan_items` | No (ciphertext) | `hooks/usePlansSync.ts` |
| Plan wizard v2 | `premium_plans` | Ciphertext when encrypted; legacy rows plaintext; context sent to AI | `lib/planWizard2Store.ts`, `planWizard2/PlanWizard2.tsx` |
| Panic contacts and scenarios | `panic_contacts`, `panic_scenarios` | **Yes** | `hooks/usePanicSetup.ts` |
| Export metadata (type, locale) | `exports` | No content | `pages/premium/RedFolder.tsx` |

The plaintext rows above are not justified for the v1.1 funnel. They are
listed so that nobody reuses these modules in `src/funnel/` and so that the
decision on them (remove, or encrypt) is taken after Board #3.
