# Data inventory

What reaches our servers (Supabase, Stripe, Resend, analytics), and why.
`CLAUDE.md` requires every piece of sensitive data stored in plaintext on the
server to be listed here with its justification. A change that sends anything
not listed here is wrong until this file is updated in the same commit and
the privacy-reviewer has passed it.

Last reviewed: 2026-12-25 (`/build` and `/go`: events `build_started`, `build_done`, `page` in the payment metadata; new events `buy_opened`, `alert_tried`, `cancel_reason`; angles `alert`, `parents`). Earlier: 2026-12-24 (Board #3: the Dutch landing sells directly, `from`, new funnel events). Earlier: 2026-12-22 (shorter consent question, `hackers` banner angle). Earlier: 2026-12-17 (privacy-first ad measurement: Plausible purchase from the server, Meta Conversions API with consent). Earlier: 2026-12-16 (C15e: banner angle). First written in the Phase A audit (`docs/PHASE_A_AUDIT.md` section 2).

## 1. Red Folder funnel (v1.1, conversion sprint)

Rule from `docs/BOARD_DECISIONS.md`: the household check answers, the Red
Folder builder fields and the generated PDF never leave the browser. They
live in the browser's local storage on the device where they were typed.

| Data | Where | Why | Sensitive? |
|---|---|---|---|
| Email, country, household size (number), created_at, emailed_at | `leads` table, written by `send-supply-list` | Optional "Email me this supply list" on `/result`, or "Email me this list" on `/` (Board #3, same function and fields); the user types the email. Kept up to 12 months, deleted straight away on request to welcome@am-i-ready.com (purged by hand; no automatic job yet) | Email only |
| Email, household size, market (no other answer) | `send-supply-list` → Resend | The generic list for that household size, in the market's units; at most one email per address a day | Email only |
| Email, Stripe Checkout Session id, paid_at, unlock token, market, receipt_sent_at, conversion_reported_at (a time only) | `purchases` table, written by `verify-purchase` or `red-folder-webhook` (same row, same data) | Server-verified unlock, the re-download link, and sending the receipt once. Kept as long as tax law requires sales records (7 years in NL) and for support | Email only |
| Market, price shown (amount, currency), and `from` (`landing` or `builder`) when `/` or `/build` opened the payment | `create-red-folder-checkout`; market, and `from` as `page`, also in the metadata of the Checkout Session and its payment | Charge the market's Stripe Price, and refuse if it differs from the price shown; `from` picks the page that cancelling returns to and tells the two pages' sales apart | No |
| `ad_consent` ("true"/"false"), `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` (no email, at most 200 characters each) | `create-red-folder-checkout` → Checkout Session metadata (not the PaymentIntent) | Count each sale for the campaign that brought it (Plausible), and know whether Meta may be told. Basis: legitimate interest. Kept with the payment at Stripe, as long as the sales record (7 years in NL) | No |
| `pl_ip`: the buyer's IP address with its last part removed (IPv4 last block 0, IPv6 first 48 bits), `pl_ua`: the browser's user agent, both from the checkout request | `create-red-folder-checkout` → Checkout Session metadata, every purchase | Plausible drops server-sent events that carry a server address or a bot user agent; these make the server-sent `purchase` count (owner decision 2026-12-17). Basis: legitimate interest. Kept with the payment at Stripe, as long as the sales record (7 years in NL). The full IP is never stored: anything that is not a plain IPv4 or IPv6 address (a port, a mapped address) is dropped, not masked | Masked IP: low |
| `fbc` (`fb.1.<ms>.<fbclid>`), `fbp` (`fb.1.<ms>.<10 random digits>`), `ua` (user agent) | `create-red-folder-checkout` → Checkout Session metadata, **only when `ad_consent` is true** | Meta `Purchase` attribution (below). Basis: consent. Kept with the payment at Stripe, as long as the sales record | Advertising ids |
| Immediate-delivery consent (a yes, no personal data; asked on the UK and US pages only since 2026-12-25) | `create-red-folder-checkout`; kept as `digital_consent` (`immediate_delivery_v2` since 2026-12-24, when our own 14-day refund was added beside the statutory waiver) in the Checkout Session metadata | Proof that the buyer asked for immediate delivery and acknowledged the end of the 14-day withdrawal right (EU Consumer Rights Directive art. 16(m)) | No |
| Purchase id, question key, yes/no | `survey_answers` table | Two one-click questions on `/success`. Linked to the buyer's email through `purchase_id`; kept with the purchase (cascade delete) | No |
| Email, source, created_at | `waitlist` table | `/continuity/waitlist` (Offer B fake door). No client can read or delete it; kept up to 12 months; the owner deletes an address straight away on request to welcome@am-i-ready.com (no automatic deletion job yet: the owner purges rows older than 12 months by hand) | Email only |
| Page path, referrer (`document.referrer` without its query or hash since 2026-12-24; before that it could hold an unlock token or session id when a buyer left `/unlock` or `/success` by a full page load), user agent, random tab session id, user_id for signed-in legacy accounts | `page_views` table, written by `hooks/usePageTracking.ts` on every route for every visitor | Page usage (legitimate interest). Kept up to 12 months, purged by hand (no automatic job yet) | No answers, no email |
| Email, card and billing details | Stripe | Payment; we never see the card | Held by Stripe |
| Email address, receipt, unlock link (no PDF, no answers) | Resend | Purchase email | Email only |
| Page path (query and hash removed except UTM), referrer (another site's origin only; none for our own pages), event name, UTM parameters, market, banner angle when the visit came with `?angle=` (one of `gov`, `fridge`, `blackout`, `kit`, `hackers`, `alert`, `parents`; C15e), and per event only: section number and, when the visitor used "Skip", `skipped: "true"` (`builder_section_completed`; it says a section was left to fill in by hand, never what was in it), question key and yes/no (`survey_answered`), the guide's slug (`guide_cta_click`, the one button of an organic guide; S2.11), and which of our two pages the payment button was on (`buy_clicked`, `checkout_started`). `cancel_reason` carries one of four fixed reasons (`price`, `see_first`, `method`, `later`) tapped after leaving Stripe. `list_opened`, `buy_opened`, `build_started`, `build_done`, `alert_tried`, `offer_viewed` and `printed_interest` carry nothing of their own: never the number of people chosen on `/`, the lines ticked in its check or the answer given to the example alert; Plausible's automatic engagement events add scroll depth and time on page. No cookies, no answers. IP address and user agent reach Plausible with each request and are used to count unique visitors, not stored | Plausible, only when the build sets `VITE_PLAUSIBLE_DOMAIN` | Funnel measurement (11 events, and 4 of the pay-first landing) and the guides' call to action (1 event) | No |
| `purchase` with `https://am-i-ready.com/success` plus the session's UTM parameters as page URL, `market`, revenue (amount Stripe charged, in major units, and currency); headers: `pl_ua` as User-Agent (a fixed ordinary browser string when missing), `pl_ip` as X-Forwarded-For | Plausible Events API, sent by `red-folder-webhook` once per paid session (`conversion_reported_at`), with or without ad consent, only when `PLAUSIBLE_DOMAIN` is set. The browser no longer sends `purchase` to Plausible | Revenue per campaign, including buyers who close the tab before `/success` | Masked IP only |
| `ViewContent` (on `/preview`, once per tab) and `InitiateCheckout` (checkout click, with the price shown): event name, random event id, `fbp`, `fbc` if any, value and currency; Meta also gets the visitor's IP address and user agent, read from the request by our function, and the fixed page URL `https://am-i-ready.com/preview` | Browser → our `ad-event` function → Meta Platforms Ireland (Conversions API), **only after "Allow ad measurement"**, only from `/preview`; never from `/start`, `/result` or `/folder`; only when `META_PIXEL_ID` and `META_CAPI_TOKEN` are set | Which ads lead to the preview and the checkout | Advertising ids, IP |
| `Purchase`: `event_id` = Checkout Session id, value and currency Stripe charged, page URL `https://am-i-ready.com/success`, `fbc`, `fbp`, user agent (from the metadata), `em` (email trimmed, lower case, SHA-256), `country` (Stripe billing country, ISO-2 lower case, SHA-256) | `red-folder-webhook` → Meta Platforms Ireland (Conversions API), once per paid session, **only when the session's `ad_consent` is "true"** and the Meta secrets are set | Which ads lead to sales (Event Match Quality) | Hashed email; the hash is how Meta matches its accounts |
| Conversion value and currency on `purchase`, the page path without query (no referrer, no automatic page views), plus what the Google tag collects itself on every page once loaded (a Google advertising cookie, IP address, browser details, ad click id) | Google Ads, only when the build sets `VITE_GOOGLE_ADS_CONVERSION` **and** the visitor chose "Allow ad measurement" (`amiready.consent.ads.v2`; the Google-only answer `amiready.consent.ads.v1` of C12 no longer counts) | Which ad brought a buyer | No answer from the funnel; the cookie is why consent is asked |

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

Attribution in this browser (`src/analytics/attribution.ts`):
`amiready.attribution.utm.v1` keeps the UTM parameters of the last campaign
link for 30 days, with no consent question (campaign labels, no
identifier; our own cookieless measurement, Dutch analytics exemption, art.
11.7a Telecommunicatiewet). `amiready.consent.ads.v2` keeps the answer to
the ad measurement banner for 30 days and, only after "Allow ad
measurement", `fbp` and `fbc`. An `fbclid` in the address is held in memory
only until the visitor answers (a reload drops it) and removed from the
address bar at once; without consent no byte of it is stored.
`amiready.ad.viewcontent.v1` (session storage, only after consent) stops a
second ViewContent in the same tab.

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
The banner angle (`?angle=`, one of seven fixed values) is kept the same
way (`amiready.analytics.angle.v1`, C15e); any other value is ignored.
`/go` keeps which of the two Dutch selling pages this device was given (`/` or
`/build`) in local storage (`amiready.split.v1`), so a second ad click shows
the same one. It is a page address, not an id, and is never sent.
The checkout request says which page opened it (`from`: `landing` or
`builder`), kept at Stripe as `page` in the payment's metadata. The four
answers given on `/build` (adults, children, daily medication, pets) are saved
on the device like the household check's and are not sent. The optional "email me this list" form
there is the one on `/`: it sends the household size with the email.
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
