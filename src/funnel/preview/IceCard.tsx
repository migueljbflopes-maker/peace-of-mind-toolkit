import type { Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import { alertSummary, emergencyNumber, householdName } from "../pdf/content";
import { PREVIEW } from "../copy/preview";

/**
 * One of the three ICE cards of page 8, drawn in HTML from the visitor's
 * own answers and shown unblurred on /preview (C13, CRO 5): proof that the
 * pack is theirs. Nothing here leaves the browser.
 */
export function IceCard({ folder, check }: { folder: Folder; check: HouseholdCheck }) {
  const away = folder.outOfAreaContact;
  const meet = folder.plans.stay.meetingPoint.trim() || folder.plans.leave.meetingPoint.trim();
  const alerts = alertSummary(folder.people);
  const label = "font-mono text-[9px] uppercase tracking-[0.12em] text-ink-muted";
  const blank = <span className="mt-2 block border-b border-dotted border-ink/40" aria-label="blank line" />;
  return (
    <figure className="mx-auto w-[220px]">
      <div
        className="relative rounded-[6px] border border-dashed border-ink/40 bg-white px-4 pb-3 pt-4 text-ink"
        style={{ aspectRatio: "54 / 85.6" }}
        aria-label={PREVIEW.iceLabel}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-[5px] rounded-t-[6px] bg-dossier" />
        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.12em]">ICE · Emergency card</p>
        <p className="mt-0.5 truncate text-[11px] text-ink-muted">{householdName(folder.people[0]?.name ?? "")}</p>
        <div className="my-2 border-t border-rule" />
        <p className={label}>Call first (out of area)</p>
        {away.name.trim() || away.phone.trim() ? (
          <>
            <p className="truncate text-[13px] font-semibold">{away.name.trim() || "—"}</p>
            <p className="font-mono text-[13px] font-medium tabular-nums">{away.phone.trim()}</p>
          </>
        ) : (
          blank
        )}
        <p className={`${label} mt-2`}>Meeting point</p>
        {meet ? <p className="line-clamp-2 text-[12px] leading-snug">{meet}</p> : blank}
        <p className={`${label} mt-2`}>Critical allergies / medication</p>
        {alerts ? <p className="line-clamp-3 border-l-2 border-dossier pl-2 text-[11.5px] font-semibold leading-snug">{alerts}</p> : blank}
        <div className="absolute inset-x-4 bottom-3 border-t border-rule pt-1.5">
          <p className={label}>Emergency</p>
          <p className="font-mono text-[22px] font-medium leading-tight text-dossier-ink">{emergencyNumber(check.country)}</p>
        </div>
      </div>
      <figcaption className="mt-2 text-center text-xs text-muted-foreground">{PREVIEW.iceCaption}</figcaption>
    </figure>
  );
}

/** Which of the 8 sections (6 core, fridge sheet, cut-out kit) already hold the visitor's own answers. */
export function filledPages(folder: Folder): boolean[] {
  const any = (...v: string[]) => v.some((s) => s.trim() !== "");
  return [
    folder.people.some((p) => any(p.name, p.allergies, p.medication)),
    any(folder.outOfAreaContact.name, folder.outOfAreaContact.phone, ...folder.localContacts.flatMap((c) => [c.name, c.phone])),
    any(folder.plans.stay.meetingPoint, folder.plans.leave.meetingPoint, folder.plans.leave.destination),
    true, // the supply list is calculated from the household check
    any(folder.documents.originalsLocation, folder.documents.copies),
    any(folder.house.water, folder.house.gas, folder.house.fuseBox),
    true, // the fridge sheet is made from the pages above
    true, // so are the ICE cards, the door sign and the spine label
  ];
}
