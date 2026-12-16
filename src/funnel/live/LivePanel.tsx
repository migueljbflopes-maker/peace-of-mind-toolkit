import type { ReactNode } from "react";
import { Check, Circle, Lock } from "lucide-react";
import { householdCapabilities } from "../capabilities";
import { cn } from "@/lib/utils";
import { RED_FOLDER_CONTENTS } from "@/config/redFolder";
import type { Market } from "../markets";
import type { HouseholdCheck } from "../householdCheck";
import type { Folder } from "../folder";
import { DAYS, MEALS_PER_PERSON_PER_DAY, householdSize, waterTotal } from "../supplyList";
import { filledPages } from "../preview/IceCard";
import { LIVE } from "../copy/en";

/**
 * "Your Red Folder — Live" (C15e): beside /start and /folder on wide
 * screens, a one-line bar above the question on phones. Everything shown
 * is read from this browser's own state; nothing here is sent anywhere.
 */

function Panel({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <aside aria-label={LIVE.title} className="sticky top-20 hidden rounded-[4px] border border-rule bg-paper-raised p-6 lg:block">
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">
        <span aria-hidden className="mr-2 inline-block h-1.5 w-1.5 -translate-y-px rounded-full bg-ink" />
        {LIVE.title}
      </p>
      <div className="mt-5 space-y-6">{children}</div>
      <p className="mt-6 flex items-center gap-1.5 border-t border-rule pt-4 text-xs text-ink-muted">
        <Lock className="h-3 w-3" strokeWidth={1.75} aria-hidden />
        {footer ?? LIVE.localOnly}
      </p>
    </aside>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule py-2.5 last:border-b-0">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="text-right font-mono text-[15px] font-medium tabular-nums text-ink">{value}</dd>
    </div>
  );
}

type PageStatus = "filled" | "auto" | "open";

function PageList({ status }: { status: PageStatus[] }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{LIVE.pagesTitle}</p>
      <ol className="mt-2">
        {RED_FOLDER_CONTENTS.map((page, i) => {
          const s = status[i];
          const label = s === "filled" ? LIVE.statusFilled : s === "auto" ? LIVE.statusAuto : LIVE.statusOpen;
          return (
            <li key={page} className="flex items-center gap-3 py-1.5 text-sm">
              <span className="w-5 font-mono text-[12px] tabular-nums text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
              <span className={cn("flex-1", s === "open" ? "text-ink-muted" : "text-ink")}>{page}</span>
              <span className="sr-only">{label}</span>
              {s === "open" ? (
                <Circle aria-hidden className="h-3.5 w-3.5 text-ink-muted/50" strokeWidth={1.75} />
              ) : (
                <Check aria-hidden className="h-4 w-4 text-ink" strokeWidth={1.75} />
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Phones: one quiet line, so the keyboard keeps the screen. */
export function LiveBar({ parts }: { parts: string[] }) {
  return (
    <p className="mb-4 flex items-center gap-2 overflow-hidden whitespace-nowrap rounded-[4px] border border-rule bg-paper-raised px-3 py-2 font-mono text-[12px] tabular-nums text-ink-muted lg:hidden">
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
      <span className="min-w-0 truncate">
        {LIVE.barLabel}: {parts.join(" · ")}
      </span>
    </p>
  );
}

// ---- /start -------------------------------------------------------------

export function checkFigures(check: HouseholdCheck, market: Market) {
  const people = householdSize(check);
  return {
    people,
    water: people > 0 ? `${waterTotal(people, market)} ${market.water.unit}` : LIVE.notYet,
    meals: people > 0 ? String(people * MEALS_PER_PERSON_PER_DAY * DAYS) : LIVE.notYet,
  };
}

export function checkBarParts(check: HouseholdCheck, market: Market, saved = true): string[] {
  const f = checkFigures(check, market);
  return [f.people > 0 ? f.water : LIVE.notYet, LIVE.kit, saved ? LIVE.savedLocally : LIVE.notSaved];
}

export function CheckLivePanel({ check, market }: { check: HouseholdCheck; market: Market }) {
  const f = checkFigures(check, market);
  const cap = householdCapabilities(check, null, market.id);
  return (
    <Panel footer={LIVE.checkFooter}>
      <div>
        <dl>
          <Row label={LIVE.household} value={f.people > 0 ? LIVE.people(f.people) : LIVE.notYet} />
          <Row label={LIVE.water} value={f.water} />
          <Row label={LIVE.meals} value={f.meals} />
          <Row label={LIVE.pets} value={cap.hasPets ? LIVE.added : LIVE.notYet} />
          <Row label={LIVE.medication} value={cap.hasMedication ? LIVE.added : LIVE.notYet} />
        </dl>
        <p className="mt-2 text-xs text-ink-muted">{LIVE.fromAnswers}</p>
      </div>
      <PageList status={RED_FOLDER_CONTENTS.map(() => "auto" as const)} />
    </Panel>
  );
}

// ---- /folder ------------------------------------------------------------

const AUTO_PAGES = new Set([3, 6, 7]); // supply list, fridge sheet, cut-out kit

export function folderStatus(folder: Folder): PageStatus[] {
  return filledPages(folder).map((filled, i) => (AUTO_PAGES.has(i) ? "auto" : filled ? "filled" : "open"));
}

export function folderBarParts(folder: Folder, saved = true): string[] {
  const ready = folderStatus(folder).filter((s) => s !== "open").length;
  return [LIVE.bar(ready, RED_FOLDER_CONTENTS.length), saved ? LIVE.savedLocally : LIVE.notSaved];
}

function familyName(folder: Folder): string {
  const names = folder.people.map((p) => p.name.trim()).filter(Boolean);
  if (!names.length) return LIVE.familyFallback;
  const surnames = names.map((n) => n.split(/\s+/).slice(1).join(" ")).filter(Boolean);
  const surname = surnames[0];
  return surname && surnames.every((s) => s === surname) ? `The ${surname} household` : names.join(", ");
}

export function FolderLivePanel({ folder }: { folder: Folder }) {
  const status = folderStatus(folder);
  const ready = status.filter((s) => s !== "open").length;
  const alerts = folder.people
    .map((p, i) => ({ who: p.name.trim().split(/\s+/)[0] || `Person ${i + 1}`, what: [p.allergies.trim(), p.medication.trim()].filter(Boolean).join(" · ") }))
    .filter((a) => a.what);
  const away = folder.outOfAreaContact;
  const local = folder.localContacts.find((c) => c.name.trim() || c.phone.trim());
  const call = [away, local].filter((c): c is NonNullable<typeof c> => !!c && !!(c.name.trim() || c.phone.trim()));

  return (
    <Panel>
      <div className="rounded-[4px] border border-rule bg-paper p-4">
        <p className="break-words text-lg font-semibold leading-6 text-ink">{familyName(folder)}</p>
        {folder.homeAddress.trim() && (
          <p className="mt-1 line-clamp-2 break-words text-sm text-ink-muted">
            <span className="sr-only">{LIVE.address}: </span>
            {folder.homeAddress}
          </p>
        )}
        <div className="mt-4 grid gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{LIVE.medicalAlerts}</p>
            {alerts.length ? (
              <ul className="mt-1.5 space-y-1">
                {alerts.slice(0, 4).map((a, i) => (
                  <li key={i} className="border-l-2 border-dossier pl-2 text-sm leading-5 text-ink">
                    <span className="font-medium">{a.who}:</span> <span className="break-words">{a.what}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm text-ink-muted">{LIVE.noAlerts}</p>
            )}
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{LIVE.callFirst}</p>
            {call.length ? (
              <ul className="mt-1.5 space-y-1">
                {call.map((c, i) => (
                  <li key={i} className="flex justify-between gap-3 text-sm">
                    <span className="truncate text-ink">{c.name || "—"}</span>
                    <span className="shrink-0 font-mono tabular-nums text-ink">{c.phone}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-sm text-ink-muted">{LIVE.noAlerts}</p>
            )}
          </div>
        </div>
      </div>
      <div>
        <div className="flex items-baseline justify-between">
          <p className="text-sm text-ink">{LIVE.pagesReady(ready, status.length)}</p>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-rule" aria-hidden>
          <div className="h-full bg-ink transition-[width] duration-200" style={{ width: `${(ready / status.length) * 100}%` }} />
        </div>
      </div>
      <PageList status={status} />
    </Panel>
  );
}
