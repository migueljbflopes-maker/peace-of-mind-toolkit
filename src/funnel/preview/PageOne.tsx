import type { CSSProperties, ReactNode } from "react";
import type { Folder, Person } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { emergencyNumber, formatBirthDate, formatDate, householdName } from "../pdf/content";

/**
 * Page 1 of the Red Folder PDF (src/funnel/pdf/redFolderPdf.ts, section 01
 * People) drawn in HTML from the visitor's own answers, so /preview shows
 * the real thing without generating the PDF. Sizes are in millimetres of
 * the A4 page, scaled to the width of the box (container query units).
 */
const mm = (v: number) => `${((v * 100) / 210).toFixed(3)}cqw`;
const pt = (v: number) => mm(v * 0.3528);
const RED = "rgb(168,32,26)";
const MUTED = "rgb(96,100,106)";
const RULE = "rgb(210,212,215)";

const caps = (size = 7, color = MUTED): CSSProperties => ({
  fontSize: pt(size),
  fontWeight: 700,
  letterSpacing: mm(0.35),
  textTransform: "uppercase",
  color,
});

function Field({ label, value, lines = 1 }: { label: string; value: string; lines?: number }) {
  return (
    <div style={{ marginBottom: mm(2.4) }}>
      <div style={caps()}>{label}</div>
      {value.trim() ? (
        <div style={{ fontSize: pt(10.5), marginTop: mm(1) }}>{value}</div>
      ) : (
        Array.from({ length: lines }, (_, i) => <div key={i} style={{ borderBottom: `${mm(0.25)} solid ${RULE}`, height: mm(i === 0 ? 5 : 7) }} />)
      )}
    </div>
  );
}

function Card({ person, index }: { person: Person; index: number }) {
  const born = formatBirthDate(person.dateOfBirth);
  return (
    <div
      style={{
        border: `${mm(0.3)} solid ${RULE}`,
        borderLeft: `${mm(1.2)} solid ${RED}`,
        borderRadius: mm(1.5),
        padding: mm(4.5),
      }}
    >
      <div style={{ fontSize: pt(12.5), fontWeight: 700 }}>{person.name.trim() || `Person ${index + 1}`}</div>
      <div style={{ fontSize: pt(8.5), color: MUTED, marginBottom: mm(3) }}>{born ? `Born ${born}` : "Born ______________"}</div>
      <Field label="Allergies" value={person.allergies} />
      <Field label="Blood type" value={person.bloodType} />
      <Field label="Medication and dose" value={person.medication} lines={2} />
    </div>
  );
}

function StripColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <div style={caps(7, RED)}>{title}</div>
      <div style={{ marginTop: mm(2) }}>{children}</div>
    </div>
  );
}

export function PageOne({ folder, check, updatedAt }: { folder: Folder; check: HouseholdCheck; updatedAt: Date }) {
  const away = folder.outOfAreaContact;
  const meet = folder.plans.stay.meetingPoint || folder.plans.leave.meetingPoint;
  const blank = <div style={{ borderBottom: `${mm(0.25)} solid ${RULE}`, height: mm(6) }} />;
  return (
    <div style={{ containerType: "inline-size" }} className="w-full">
      <article
        aria-label="Page 1 of your Red Folder"
        className="relative bg-white text-[rgb(28,30,33)] shadow-xl ring-1 ring-black/5"
        style={{ aspectRatio: "210 / 297", fontFamily: "Helvetica, Arial, sans-serif", lineHeight: 1.35, overflow: "hidden" }}
      >
        <div style={{ height: mm(5), background: RED }} />
        <div style={{ padding: `0 ${mm(18)}` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: mm(7), paddingBottom: mm(3), borderBottom: `${mm(0.25)} solid ${RULE}` }}>
            <span style={caps(8, RED)}>Red Folder</span>
            <span style={{ fontSize: pt(8), color: MUTED }}>{householdName(folder.people[0]?.name ?? "")}</span>
          </div>
          <div style={{ ...caps(7.5, RED), marginTop: mm(12) }}>01 · People</div>
          <h2 style={{ fontSize: pt(22), fontWeight: 700, margin: `${mm(2)} 0 ${mm(2)}` }}>People</h2>
          <p style={{ fontSize: pt(10), color: MUTED, marginBottom: mm(5) }}>
            Who lives here, and what a doctor or a helper needs to know about each person.
          </p>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: mm(3),
              background: "rgb(251,238,236)",
              border: `${mm(0.3)} solid ${RED}`,
              borderRadius: mm(1.5),
              padding: mm(5),
              marginBottom: mm(8),
            }}
          >
            <StripColumn title="Emergency number">
              <div style={{ fontSize: pt(22), fontWeight: 700, color: RED, lineHeight: 1 }}>{emergencyNumber(check.country)}</div>
            </StripColumn>
            <StripColumn title="Out-of-area contact">
              {away.name || away.phone ? (
                <>
                  <div style={{ fontSize: pt(10.5), fontWeight: 700 }}>{away.name}</div>
                  <div style={{ fontSize: pt(10.5) }}>{away.phone}</div>
                </>
              ) : (
                blank
              )}
            </StripColumn>
            <StripColumn title="If we are apart, meet at">
              {meet ? <div style={{ fontSize: pt(10.5), fontWeight: 700 }}>{meet}</div> : blank}
            </StripColumn>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: mm(6) }}>
            {folder.people.slice(0, 4).map((person, i) => (
              <Card key={i} person={person} index={i} />
            ))}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: mm(18),
            right: mm(18),
            bottom: mm(7),
            display: "flex",
            justifyContent: "space-between",
            fontSize: pt(7.5),
            color: MUTED,
            borderTop: `${mm(0.25)} solid ${RULE}`,
            paddingTop: mm(3),
          }}
        >
          <span>Last updated {formatDate(updatedAt)}</span>
          <span>Page 1</span>
        </div>
      </article>
    </div>
  );
}
