# Red Folder PDF: design spec ("Swiss Field Manual")

Owner decision of 2026-12-15, block C9c. It is the €29 / £25 / $29 product,
so it must read as an official field manual a household keeps in a ring
binder: dense, practical, printable in black and white on a home laser
printer. Screen rules are in `docs/DESIGN_SYSTEM.md`.

Code: `src/funnel/pdf/` (`layout.ts` for the grid, colours and type;
`content.ts` for fixed wording; `redFolderPdf.ts` for the pages). It is
built 100% in the browser and loaded on demand through `lazy.ts`
(dynamic import), so jsPDF and the fonts never weigh on the landing page.

## 1. Principles

- European civil-protection manual, Swiss typography, Dieter Rams / Field
  Notes. No decoration that does not carry information. No emojis, no heavy
  rounded boxes, no repeated titles (the badge `01` and the title sit on
  one line; the title is never repeated under it).
- **No extra work for the user.** The `/folder` builder gained one optional
  field (home address). Everything else that makes the folder richer is
  pre-filled by market, written as protocol, or left as clean *pen-only*
  lines to fill in by hand after printing.
- **Print-first, ink-safe.** White paper. Every distinction survives
  greyscale: red is never the only signal.
- **Never invent official figures.** Only the market's water rule and kit
  list are credited to the official source; meals and items marked `*` are
  labelled as our practical additions.

## 2. Page

| | A4 (NL, UK) | US Letter (US) |
|---|---|---|
| Size | 210 × 297 mm | 215.9 × 279.4 mm |
| Margins | left 20 (punch holes), right 14, top 13, bottom 13 | same |

The length depends on the household (Red Folder v2): a cover, "Start here:
20 minutes", the 6 core sections, a section 07 for children, pets or support
needs only when one applies, then 2 bonus sheets (fridge sheet, cut-out kit
with one ICE card per person, at least 3). A section continues on an extra
page with "(CONTINUED)" in the header when its content does not fit; nothing
is ever cut off, the home address included (it shrinks to stay within three
lines, and takes more lines only past that). Running headers say
"PAGE NN / TT" for the numbered pages and "BONUS n / m" for the bonus sheets.
No copy outside the PDF states a fixed number of pages; /preview shows the
real total, counted by building the PDF in the browser.

Words that differ between British and American English (nappies/diapers,
driving licences/driver's licenses, fuse box/breaker panel, power
cut/outage, GP/pediatrician) come from `word()` in `content.ts`, by the
market's `spelling`.

## 3. Colour and lines

| Role | Value |
|---|---|
| Main ink | `#18181B` |
| Secondary ink | `#52525B` |
| "None" entries | `#52525B` (secondary ink) |
| Structural rule | `#18181B`, 0.45 mm |
| Hairline divider | `#D4D4D8`, 0.22 mm |
| Header and band fill | `#F4F4F5` |
| Signal red | `#991B1B` (8.3:1 on white) |

Signal red is surgical: the top bar (2.5 mm on page 1, 1 mm on pages 2–6),
the section badges `01`–`06`, the emergency number, the left bar of a real
allergy or medication alert, the top edge of the wallet cards. An allergy
or medication of "None" / "None known" prints in secondary ink without a
bar, so a paramedic's eye goes straight to the entries that matter.

Every text colour reaches 7:1 contrast on white (V2-1), white on the red
bar too. Red never carries meaning alone: each alert bar has a printed
"!" beside it, so a black-and-white print keeps the alerts.

## 4. Type

IBM Plex Sans (Regular, SemiBold, Bold) and IBM Plex Mono (Regular,
Medium), Latin subsets embedded in the lazy PDF chunk
(`scripts/build-pdf-fonts.py`, 192 KB of TTF). Plex is a Reserved Font
Name under the SIL OFL 1.1, so the subsets are renamed "Folder Sans" and
"Folder Mono"; the licence travels with them (`src/funnel/pdf/fonts/OFL.txt`).

Mono is used for every phone number, date, dose amount, litre or gallon
figure and emergency number. Dates are ISO (`2026-12-15`), read the same
in every market. Labels are spaced capitals, 8 pt SemiBold.

### Print rules (V2-1)

- Nothing is printed below 8 pt (`MIN_PT`), wallet cards and footer included.
- Instructions (Start here, first 5 minutes, the scenario cards, the
  "when to stay or leave" band, gas warning, siren and alert set-up) are
  10 pt (`INSTRUCTION_PT`).
- Lines to write on are at least 8 mm apart (`PEN_GAP`); the 54 × 85.6 mm
  wallet cards are the only exception.
- Left margin 20 mm, which leaves room for a 15 mm hole punch.
- Wallet cards: exactly 54 × 85.6 mm, upright, with 3 mm crop marks 1 mm
  outside each corner.
- Form fields (AcroForm text fields) only over empty non-sensitive lines:
  names, phones, contacts, meeting points, destination, routes, shut-off
  locations, neighbours, plan notes (`FILLABLE_KINDS`). Never on
  allergies, medication, conditions, documents, insurance or accounts.
  `buildRedFolderPdf(input, { fillable: false })` turns them off.

### Dutch for third parties (V2-2, Netherlands only)

When `market.id === "nl"`, what someone else reads is Dutch first and
larger, English second: the front-door notice (GEËVACUEERD / EVACUATED,
the two tick boxes, "we left safely"), the fridge sheet's responder table
(VOOR HULPVERLENERS / FOR RESPONDERS and its column heads) and the ICE
cards (column labels, "Contactpersoon bij nood / Call first"). The rest
of the folder stays English. The Dutch comes only from
`src/funnel/pdf/i18n/nl.ts`, word for word from the v2 spec. A native
speaker reviewed the ten strings and the owner approved them on
2026-12-16; a new or changed string is marked `needsNativeReview` again. The
owner approved this exception to "English only" on 2026-12-16, for these
PDF pieces only; the UK and US PDFs are unchanged.

## 5. Header and footer

- Pages 2–6 header: 1 mm red bar; left `THE RED FOLDER · THE JANSEN
  HOUSEHOLD` (Mono 7.5 pt); right `02 / 06 · CONTACTS`. Page 8:
  `BONUS 2 / 2 · CUT-OUT KIT`. Page 7 has its own fridge banner instead.
- Every page footer, above a hairline: left `Keep printed with your
  72-hour kit · Generated offline YYYY-MM-DD`; right `Next review:
  [+6 months] · Emergency: 112 / 999 / 911`.

## 6. Pages

1. **Household & medical.** Title block (THE RED FOLDER, 19 pt), subtitle
   with the household name, home address (or a pen line). Card: emergency
   number in red Mono 14 pt, household composition, date. Grey band:
   out-of-area contact and primary meeting point. A card per person: name,
   DOB, blood type badge, allergies and medication (red bar only for real
   alerts), a pen line for conditions. Animals block when the household has
   pets (species pre-filled; vet, food, microchip by hand). Pen lines for
   responders, health insurer and nearest emergency department.
2. **Emergency contacts.** Official numbers pre-filled by
   market (NL 112, 0900-8844, 0800-9009, disaster radio MHz by hand; UK
   999/112, 101, 111, 105, 0800 111 999; US 911, Poison Control
   1-800-222-1222, 211, local police and utility by hand). Out-of-area box
   with a 1.5 mm red edge and "Text first, don't call". Local contacts and
   services table: the user's contacts, then pen-only rows for GP,
   pharmacy, school (when there are children), insurance 24 h, bank
   card-block line and spare-key holder, unless a contact already covers
   one. Three pen-only lines: nearest urgent care / ER (address & hours),
   pet-friendly backup hotel / shelter, childcare / school pickup
   authorised person. UK only: a box on the Priority Services Register
   (beready.campaign.gov.uk; also on page 6). Notes. The wallet cards
   moved to page 8.
3. **Plan A, Plan B & crisis protocols.** Stay and leave plans side by
   side; when to use which. First 5 minutes (5 numbered steps). Blackout
   and shelter rules: fridge about 4 h, full freezer 24–48 h; never burn
   charcoal or camping stoves indoors; in a smoke or chemical alert close
   up and switch off ventilation (WTW / extractor fans / HVAC by market) and
   follow NL-Alert / Emergency Alerts / Wireless Emergency Alerts; phone
   battery routine. Who does what, ways out of the area, notes (by hand).
   Since V2-1 the section takes two pages: plans, when to use which, first
   5 minutes and neighbours, who does what; then the scenario cards ("If
   this happens") whole on the second page, with notes.
4. **72-hour supply list.** Summary band: total water (litres or gallons,
   with the formula, "official rule"), total meals ("our estimate"),
   household and last kit check. Two-column checklist in five groups
   (Water & food; Power, light & radio; Medical & hygiene; Tools, warmth &
   keys; Pets & special needs), 3 mm tick boxes on the text baseline,
   `EXP __/__` on perishable lines. Extra items by hand. Source note.
5. **Documents & accounts index.** "Never write passwords or PINs here."
   Where the originals are, and which copies are in the folder. A table
   (copy tick, document, where the original lives, provider / emergency
   phone) in three groups: identity; home & insurance (with "Recent
   utility bill (proof of residence to re-enter an evacuated area)");
   medical & finance. An emergency access note, pen only, and a line for
   where the Wi-Fi network / home alarm instructions are.
6. **House utilities & phone SOS.** Water, gas, fuse box in that order,
   three equal columns; the gas warning "Only shut off if you smell gas or
   are told to. Never turn it back on yourself." Ventilation and solar
   switch-off (by hand), house and pet notes. Phone emergency SOS for
   iPhone and Android with tick boxes. Utility accounts (by hand). The
   semi-annual review log (six rows, three years) closes Start here since
   V2-1.
7. **Bonus 1 · Fridge & babysitter 1-pager (EMT-ready).** Banner `PRINT
   TWICE — STICK THIS SHEET ON YOUR FRIDGE`, "For paramedics, babysitters,
   neighbours or family stepping in". Home address large (top left),
   emergency number in red Mono 28 pt (top right). Household medical
   snapshot table: name, DOB, blood, allergies, medication & dose (red bar
   only for real alerts), plus a visitor row. Call first: out-of-area
   contact, up to three local contacts; pen lines for nearest ER / urgent
   care, who picks up the kids, alarm code location (never the code).
   Pets & house quick card: animals, vet, food; water, gas, fuse box
   locations. Notes for whoever is stepping in.
8. **Bonus 2 · Cut-out kit & evacuation sign.** Upright 54 × 85.6 mm
   ICE cards with crop marks, one per person and at least three, (out-of-area contact, meeting point, critical alerts,
   emergency number, "Paramedic tip: tuck this directly behind your ID or
   driving licence"). Front-door evacuation notice in a heavy dashed frame:
   EVACUATED, all people out, all pets out, date / time, destination and
   out-of-area contact pre-filled, notes for rescuers. Binder spine strip
   (red, `THE RED FOLDER · [HOUSEHOLD] · EMERGENCY` running up) and a cover
   label.

## 7. Verification loop

Before a PDF change is committed:

1. Render the Jansen fixture (NL, A4) and the Smith fixture (US, Letter):
   `npx vite-node scripts/render-red-folder-sample.ts out.pdf [--smith]`.
2. `pdftoppm -png -r 150` and look at every page.
3. Also render the v2 households A–D in the three markets
   (`npm run fixtures:render -- <dir>`). No clipped or overlapping text; tick boxes on
   the baseline; water, gas, fuse box in that order on page 6; page 1 sharp
   enough for the hero and `/preview`.
4. Fix and repeat, at most three rounds, then `npm run mockup` for the
   WebP images in `public/mockup/` (Jansen), `public/mockup/uk/` (Hughes)
   and `public/mockup/us/` (Smith), one image per section.

`src/funnel/pdf/redFolderPdf.test.ts` checks page counts and sizes, the
section order, the per-market numbers and units, the header and footer on
every page, the shut-off order and that an empty folder never prints
"undefined".

## Appendix: document copies (owner decision of 2026-12-17)

Only when the visitor attached photos in 05 Documents. After the bonus
sheets, one section badged `A`, numbered on its own:
`APPENDIX n / m · DOCUMENT COPIES`; `PAGE NN / TT` and `BONUS n / m` do not
change. Two copies per page, each the same height: a strong rule, `A1` in
red Mono Bold 10 pt with the title in spaced Sans Bold 10.5 pt, a 9 pt line
"Original: … · Expires YYYY-MM", a strong-ruled frame with the photo fitted
inside without distortion (contain, centred, 3 mm inset), and the 8 pt note
"Copy for reference only. The original is the valid document." The JPEG is
embedded as stored (1200 px, no re-encoding unless it was rotated).
Page 05 lists the catalog first as "Your documents" (title · expiry, where
the original lives, "Copy: appendix A1"); those entries stand in for the
generic rows they name and for the blank "Other:" rows.
