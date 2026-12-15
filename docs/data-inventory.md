# Data inventory

What reaches our servers (Supabase, Stripe, Resend, analytics), and why.
`CLAUDE.md` requires every piece of sensitive data stored in plaintext on the
server to be listed here with its justification. A change that sends anything
not listed here is wrong until this file is updated in the same commit and
the privacy-reviewer has passed it.

Last reviewed: 2026-12-15 (Phase A audit, `docs/PHASE_A_AUDIT.md` section 2).

## 1. Red Folder funnel (v1.1, conversion sprint)

Rule from `docs/BOARD_DECISIONS.md`: the household check answers, the Red
Folder builder fields and the generated PDF never leave the browser. They
live in the browser's local storage on the device where they were typed.

| Data | Where | Why | Sensitive? |
|---|---|---|---|
| Email, country, household size (number), created_at, emailed_at | `leads` table, written by `send-supply-list` | Optional "Email me this supply list" on `/result`; the user types the email | Email only |
| Email, household size, market (no other answer) | `send-supply-list` → Resend | The generic list for that household size, in the market's units; at most one email per address a day | Email only |
| Email, Stripe Checkout Session id, paid_at, unlock token, market, receipt_sent_at | `purchases` table, written by `verify-purchase` | Server-verified unlock, the re-download link, and sending the receipt once | Email only |
| Market, price shown (amount, currency) | `create-red-folder-checkout`; market also in the Checkout Session metadata | Charge the market's Stripe Price, and refuse if it differs from the price shown | No |
| Purchase id, question key, yes/no | `survey_answers` table | Two one-click questions on `/success` | No |
| Email, source, created_at | `waitlist` table | `/continuity/waitlist` | Email only |
| Email, card and billing details | Stripe | Payment; we never see the card | Held by Stripe |
| Email address, receipt, unlock link (no PDF, no answers) | Resend | Purchase email | Email only |
| Page path, event name, UTM parameters, no cookies | Plausible | Funnel measurement (11 events) | No |

Nothing else from the funnel may be sent. In particular: no builder field, no
city or postal code, no names, dates of birth, medication, contacts, plan
text, document locations, house instructions or home address (the optional
builder field added in C9b stays in local storage and is printed on page 1
only).

After a verified purchase, this browser's local storage keeps
`amiready.funnel.unlock.v1` (the unlock token, the purchase id and the
market) so `/preview` and a reload of `/success` can offer the download
again; the token is re-checked with `verify-purchase` before every offer.
`amiready.funnel.survey.v1` remembers which of the two `/success` questions
were answered. Neither holds an answer from the folder.

The market (`nl`, `uk` or `us`) is kept in the browser tab's session storage
(`amiready.funnel.market.v1`) so the funnel keeps the price and units the
visitor arrived with. It names a market, not the visitor. From C10 it is
sent to Stripe as Checkout metadata, to `send-supply-list` for the units
of the emailed list (not stored), and from C12 as a Plausible event
property; it is not sensitive.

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
| Page path, referrer, user agent, session id | `page_views` | No answers | `hooks/usePageTracking.ts` |

The plaintext rows above are not justified for the v1.1 funnel. They are
listed so that nobody reuses these modules in `src/funnel/` and so that the
decision on them (remove, or encrypt) is taken after Board #3.
