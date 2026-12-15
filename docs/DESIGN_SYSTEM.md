# Design system: "Anti-AI-Slop"

Owner decision of 2026-12-15 (conversion sprint, block C9b). It applies to
every screen of the funnel (`/`, `/uk`, `/us`, `/start`, `/result`,
`/folder`, `/preview`, `/success`, `/unlock`, `/continuity`). The printed
Red Folder has its own rules in `docs/PDF_DESIGN_SPEC.md`.

Blocks C13 to C15 apply it to the screens; it binds any new funnel UI
written before then. `scripts/visual-audit.mjs` checks it before C13 and
C15 close.

## 1. The look

A European editorial page, or a modern official dossier. It should read as
a calm civil-protection document a household keeps, not as a startup
landing page.

- **Paper, not screen.** Background is a warm off-white paper tone. Never a
  flat `#fff` page and never a cold grey.
- **Ink.** Text is charcoal, not pure black.
- **Dossier red.** One sober red, used only for the Red Folder itself and
  for the single primary call to action on a screen.
- **Nothing else colours the page.** Secondary actions are ink on paper.

## 2. Tokens

Colours are written in OKLCH so lightness steps are even. Tailwind reads
them as CSS variables.

| Token | OKLCH | Use |
|---|---|---|
| `--paper` | `oklch(0.975 0.008 85)` | Page background |
| `--paper-raised` | `oklch(0.99 0.005 85)` | Panels that sit on the page |
| `--ink` | `oklch(0.24 0.01 60)` | Body text, headings |
| `--ink-muted` | `oklch(0.47 0.01 60)` | Secondary text |
| `--rule` | `oklch(0.24 0.01 60 / 0.12)` | Borders and dividers (alpha, so they sit on any paper) |
| `--dossier-red` | `oklch(0.47 0.16 27)` | The folder, the one primary CTA, the emergency number |
| `--dossier-red-ink` | `oklch(0.40 0.15 27)` | Red text on paper (contrast ≥ 4.5:1) |

- **Borders** are alpha (`--rule`), never a solid grey.
- **Radius is concentric.** An element inside a rounded container uses
  `inner radius = outer radius − padding`. Default outer radius 12px; cards
  inside a 16px-padded panel use 0 to 4px.
- **Shadows** at most one soft, short shadow for an object that lifts off
  the paper (the folder mockup). Panels and cards have none.
- **Numbers** use `font-variant-numeric: tabular-nums` (prices, litres,
  gallons, counts, dates).

## 3. Type

At most one light editorial pair, self-hosted with `@fontsource` or
preloaded: a serif or grotesk for headings and a neutral sans for text. No
third family. Body 16px minimum on phones; line length 60 to 75
characters.

Chosen in C13: IBM Plex Sans (400, 500, 600) for headings and text and IBM
Plex Mono (400, 500) for labels, indexes and numbers, self-hosted with
`@fontsource` (latin subset). They are the PDF's families, so the screen
and the printed folder read as one object. No font is loaded from Google.

## 4. Forbidden

- Dark mode.
- Purple or blue gradients, gradient text, glassmorphism, blurred blobs.
- Heavy or stacked shadows.
- Rows of identical cards, each with an icon in a coloured circle.
- Animations longer than 200ms, scroll-triggered reveals, parallax.
- Emojis in UI copy.
- Heavy component or animation libraries (no new UI kit, no Framer Motion,
  no Lottie). shadcn/ui and lucide are what we have.

## 5. Icons

lucide only, outline only, one `strokeWidth` across the app: 1.75 (1.5 at
sizes above 24px). Never mix outline and filled icons on one screen.

## 6. Layout on phones

- `/start` and `/folder` are `min-h-[100dvh]` with the Back / Next bar
  `sticky bottom-0`, so the phone keyboard never hides "Next".
- Buttons are at least 44px tall. No horizontal scroll at 375px.
- The folder mockup on a paper background uses `mix-blend-mode: multiply`
  so white page edges disappear into the paper.
- The phone page gallery (`/preview`) fades at its edges with a soft
  `mask-image` gradient instead of hard cut-offs.

## 7. UX laws we design to

| Law | What it means here |
|---|---|
| Aesthetic-usability, Prägnanz | One idea per screen, plain shapes, generous white space. |
| Von Restorff | Only one red element per viewport: the primary CTA or the folder. |
| Progressive disclosure | One question per screen on `/start`; one section at a time on `/folder`. |
| Default effect | Steppers and tap selectors with a sensible default; no free text where a choice will do. The market preselects the country. |
| Goal-gradient | A progress bar on `/start` and `/folder`, always visible. |
| Proximity, common region | Label, field and hint grouped; related fields in one region. |
| Peak-end | `/result` and `/success` are the most polished screens of the funnel. |

## 8. Copy

English only during the sprint. Funnel strings live in
`src/funnel/copy/en.ts`; anything that changes by market (price, water
unit, emergency number, official source) comes from
`src/funnel/markets/*`. A component never writes a price, a unit or a
number itself.

## 9. Visual QA

`scripts/visual-audit.mjs` (Playwright) screenshots 1440×900 and 375×812
of `/`, `/uk`, `/us`, `/start`, `/result`, `/folder`, `/preview`,
`/success` (unlocked mock) and `/continuity`. Each image is checked for:

1. H1, one CTA and the mockup above the fold on the landing pages;
2. nothing from section 4;
3. at 375px, no horizontal overflow and every button ≥ 44px tall;
4. no banned strings;
5. one currency and one water unit per market.

Fix and repeat, at most three rounds. Lighthouse mobile on `/`:
Performance ≥ 80, Accessibility ≥ 90, no console errors.
