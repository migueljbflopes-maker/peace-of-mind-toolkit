import type { CSSProperties, ReactNode } from "react";
import type { Folder, Person } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import type { Market } from "../markets/types";
import { householdCapabilities } from "../capabilities";
import { composition, emergencyNumber, householdName, isAlert, isoDate, nextReview } from "../pdf/content";

/**
 * Page 1 of the Red Folder PDF (src/funnel/pdf/redFolderPdf.ts, "01
 * Household & medical") drawn in HTML from the visitor's own answers, so
 * /preview shows the real page without building the PDF. Sizes are
 * millimetres of the market's paper, scaled to the box (container query
 * units). Colours and type follow docs/PDF_DESIGN_SPEC.md.
 */
const INK = "#18181B";
const INK2 = "#52525B";
const QUIET = "#71717A";
const HAIR = "#D4D4D8";
const BAND = "#F4F4F5";
const RED = "#B91C1C";
const SANS = '"IBM Plex Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';

export function PageOne({ folder, check, updatedAt, market }: { folder: Folder; check: HouseholdCheck; updatedAt: Date; market: Market }) {
  const paper = market.pdfFormat === "letter" ? { w: 215.9, h: 279.4 } : { w: 210, h: 297 };
  const mm = (v: number) => `${((v * 100) / paper.w).toFixed(3)}cqw`;
  const pt = (v: number) => mm(v * 0.3528);
  const caps = (color = INK2, size = 6.4): CSSProperties => ({
    fontSize: pt(size),
    fontWeight: 600,
    letterSpacing: mm(0.28),
    textTransform: "uppercase",
    color,
  });
  const pen = (width = "100%") => <div style={{ width, borderBottom: `${mm(0.18)} dotted ${INK2}`, height: mm(5) }} />;
  const household = householdName(folder.people[0]?.name ?? "");
  const emergency = emergencyNumber(check.country);
  const away = folder.outOfAreaContact;
  const meet = folder.plans.stay.meetingPoint.trim() || folder.plans.leave.meetingPoint.trim();
  const pets = householdCapabilities(check, folder, market.id, updatedAt).hasPets ? check.pets.filter((p) => p !== "none") : [];

  const Medical = ({ label, value }: { label: string; value: string }) => (
    <div style={{ marginTop: mm(2.2) }}>
      <div style={caps()}>{label}</div>
      {!value.trim() ? (
        pen()
      ) : isAlert(value) ? (
        <div style={{ borderLeft: `${mm(1)} solid ${RED}`, paddingLeft: mm(2), fontWeight: 600, fontSize: pt(8.8), marginTop: mm(0.8) }}>{value}</div>
      ) : (
        <div style={{ color: QUIET, fontSize: pt(8.8), marginTop: mm(0.8) }}>{value}</div>
      )}
    </div>
  );

  const Card = ({ person, index }: { person: Person; index: number }) => (
    <div style={{ borderTop: `${mm(0.45)} solid ${INK}`, paddingTop: mm(1.6) }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: pt(12), fontWeight: 700 }}>{person.name.trim() || `Person ${index + 1}`}</span>
        <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: pt(7), border: `${mm(0.45)} solid ${INK}`, padding: `0 ${mm(1.2)}` }}>
          BLOOD {person.bloodType || "____"}
        </span>
      </div>
      <div style={{ fontFamily: MONO, fontSize: pt(7.6), color: INK2 }}>DOB {person.dateOfBirth || "____-__-__"}</div>
      <Medical label="Allergies" value={person.allergies} />
      <Medical label="Medication & dose" value={person.medication} />
      <div style={{ ...caps(), marginTop: mm(2.2) }}>Conditions &amp; notes (by hand)</div>
      {pen()}
    </div>
  );

  const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
    <div style={{ padding: `${mm(3)} ${mm(4)}` }}>
      <div style={caps()}>{label}</div>
      <div style={{ marginTop: mm(1.2), fontSize: pt(9.5), fontWeight: 600 }}>{children}</div>
    </div>
  );

  return (
    <div style={{ containerType: "inline-size" }} className="w-full">
      <article
        aria-label="Page 1 of your Red Folder"
        className="relative bg-white shadow-xl ring-1 ring-black/5"
        style={{ aspectRatio: `${paper.w} / ${paper.h}`, fontFamily: SANS, color: INK, lineHeight: 1.3, overflow: "hidden" }}
      >
        <div style={{ height: mm(2.5), background: RED }} />
        <div style={{ padding: `${mm(10)} ${mm(14)} 0 ${mm(20)}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: mm(8) }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: pt(19), fontWeight: 700, letterSpacing: mm(0.4), lineHeight: 1.1 }}>THE RED FOLDER</div>
              <div style={{ fontSize: pt(9), color: INK2, marginTop: mm(1.5) }}>72-Hour Household Emergency Plan · {household}</div>
              <div style={{ ...caps(), marginTop: mm(3.5) }}>{folder.homeAddress.trim() ? "Home address" : "Home address (write by hand)"}</div>
              {folder.homeAddress.trim() ? <div style={{ fontSize: pt(11), fontWeight: 600 }}>{folder.homeAddress}</div> : pen()}
            </div>
            <div style={{ flex: `0 0 ${mm(60)}`, border: `${mm(0.45)} solid ${INK}`, padding: `${mm(2.5)} ${mm(4)}` }}>
              <div style={caps()}>Emergency</div>
              <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: pt(14), color: RED, lineHeight: 1.2 }}>{emergency}</div>
              <div style={{ borderTop: `${mm(0.22)} solid ${HAIR}`, marginTop: mm(1), paddingTop: mm(1) }}>
                {[
                  ["Household", composition(check)],
                  ["Updated", isoDate(updatedAt)],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: mm(2), alignItems: "baseline" }}>
                    <span style={caps()}>{k}</span>
                    <span style={{ fontFamily: MONO, fontSize: pt(6.6), whiteSpace: "nowrap" }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{ borderTop: `${mm(0.45)} solid ${INK}`, marginTop: mm(5), paddingTop: mm(2.5), display: "flex", alignItems: "center", gap: mm(3) }}>
            <span style={{ background: RED, color: "#fff", fontFamily: MONO, fontWeight: 700, fontSize: pt(8.5), padding: `${mm(0.4)} ${mm(1.5)}` }}>01</span>
            <span style={{ fontSize: pt(11), fontWeight: 700, letterSpacing: mm(0.35) }}>HOUSEHOLD &amp; MEDICAL</span>
          </div>

          <div style={{ background: BAND, display: "grid", gridTemplateColumns: "1fr 1fr", marginTop: mm(4) }}>
            <Cell label="Out-of-area contact">
              {away.name || away.phone ? (
                <>
                  <div>{away.name}</div>
                  <div style={{ fontFamily: MONO }}>{away.phone}</div>
                </>
              ) : (
                pen()
              )}
            </Cell>
            <Cell label="Primary meeting point">{meet || pen()}</Cell>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: mm(8), rowGap: mm(6), marginTop: mm(6) }}>
            {folder.people.slice(0, 4).map((person, i) => (
              <Card key={i} person={person} index={i} />
            ))}
          </div>

          {pets.length > 0 && (
            <div style={{ borderTop: `${mm(0.45)} solid ${INK}`, marginTop: mm(7), paddingTop: mm(1.5) }}>
              <div style={caps(INK)}>Animals</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: mm(6), marginTop: mm(2) }}>
                {["Name & species", "Vet (name & phone)", "Food & medication", "Microchip #"].map((label) => (
                  <div key={label}>
                    <div style={caps()}>{label}</div>
                    {pen()}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ position: "absolute", left: mm(20), right: mm(14), bottom: mm(17), borderTop: `${mm(0.45)} solid ${INK}` }}>
          {["Health insurer & policy # (write by hand)", "Nearest hospital with an emergency department"].map((label) => (
            <div key={label} style={{ display: "grid", gridTemplateColumns: `${mm(74)} 1fr`, alignItems: "end", marginTop: mm(2) }}>
              <span style={caps()}>{label}</span>
              {pen()}
            </div>
          ))}
        </div>

        <div
          style={{
            position: "absolute",
            left: mm(20),
            right: mm(14),
            bottom: mm(10),
            display: "flex",
            justifyContent: "space-between",
            fontSize: pt(6.8),
            color: INK2,
            borderTop: `${mm(0.22)} solid ${HAIR}`,
            paddingTop: mm(1.5),
          }}
        >
          <span>Keep printed with your 72-hour kit · Generated offline {isoDate(updatedAt)}</span>
          <span>
            Next review: {isoDate(nextReview(updatedAt))} · Emergency: {emergency}
          </span>
        </div>
      </article>
    </div>
  );
}
