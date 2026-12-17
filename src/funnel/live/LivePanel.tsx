import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Lock, Plus } from "lucide-react";
import { householdCapabilities } from "../capabilities";
import { RED_FOLDER_CONTENTS } from "@/config/redFolder";
import type { Market } from "../markets";
import type { HouseholdCheck } from "../householdCheck";
import type { Folder } from "../folder";
import { DAYS, MEALS_PER_PERSON_PER_DAY, householdSize, waterTotal } from "../supplyList";
import { filledPages } from "../preview/IceCard";
import { LIVE, UNLOCKS } from "../copy/en";
import { copiesUnlock, unlocks, type Unlock } from "./unlocks";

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

/** What the answers have added so far, each line something the PDF prints (unlocks.ts). */
function UnlockList({ items, pages }: { items: Unlock[]; pages?: number | null }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-ink-muted">{UNLOCKS.title}</p>
      {pages ? <p className="mt-2 text-sm font-semibold text-ink" data-testid="live-pages">{UNLOCKS.pages(pages)}</p> : null}
      <ul className="mt-2" aria-label={UNLOCKS.title}>
        {items.length ? (
          items.map((u) => (
            <li key={u.id} className="flex items-start gap-2.5 border-b border-rule py-2 text-sm leading-5 text-ink last:border-b-0">
              {u.id === "calculated" ? (
                <Check aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              ) : (
                <Plus aria-hidden className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              )}
              <span>{u.text.replace(/^\+ /, "")}</span>
            </li>
          ))
        ) : (
          <li className="py-2 text-sm text-ink-muted">{LIVE.notYet}</li>
        )}
      </ul>
    </div>
  );
}

/** The unlock that appeared last, so the phone's bar can name it. Before any change: the last in the list. */
function useLatest(items: Unlock[]): Unlock | undefined {
  const seen = useRef<Set<string> | null>(null);
  const [latest, setLatest] = useState<string | undefined>(() => items[items.length - 1]?.id);
  const key = items.map((u) => u.id).join(",");
  useEffect(() => {
    const ids = items.map((u) => u.id);
    if (seen.current) {
      const added = ids.find((id) => !seen.current!.has(id));
      if (added) setLatest(added);
    }
    seen.current = new Set(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return items.find((u) => u.id === latest) ?? items[items.length - 1];
}

/**
 * Phones: one quiet line of fixed height, so the keyboard keeps the screen
 * and the layout never jumps. A tap opens everything added so far. Below
 * 400 px the line drops its "Live:" label and says "Saved", so the page total
 * and the saved state always fit whole on a 375 px screen.
 */
export function LiveBar({
  parts,
  saved = true,
  items,
  pages,
  latestFirst = false,
}: {
  parts: string[];
  saved?: boolean;
  items: Unlock[];
  pages?: number | null;
  latestFirst?: boolean;
}) {
  const latest = useLatest(items);
  const line = latestFirst ? [latest?.short ?? LIVE.notYet, ...parts] : parts;
  const full = `${LIVE.barLabel}: ${[...line, saved ? LIVE.savedLocally : LIVE.notSaved].join(" · ")}`;
  const compact = [...line, saved ? LIVE.savedShort : LIVE.notSaved].join(" · ");
  return (
    <details className="group mb-4 rounded-[4px] border border-rule bg-paper-raised lg:hidden" data-testid="live-bar">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 px-3 font-mono text-[12px] tabular-nums text-ink-muted [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
        <span className="hidden min-w-0 flex-1 truncate whitespace-nowrap min-[400px]:block">{full}</span>
        <span className="min-w-0 flex-1 truncate whitespace-nowrap min-[400px]:hidden">{compact}</span>
        <ChevronDown aria-hidden className="h-3.5 w-3.5 shrink-0 transition-transform group-open:rotate-180" strokeWidth={1.75} />
        <span className="sr-only">{UNLOCKS.more}</span>
      </summary>
      <div className="border-t border-rule px-3 pb-3 pt-2">
        <UnlockList items={items} pages={pages} />
      </div>
    </details>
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
      <UnlockList items={unlocks(check, market)} />
    </Panel>
  );
}

// ---- /folder ------------------------------------------------------------

const AUTO_PAGES = new Set([3, 6, 7]); // supply list, fridge sheet, cut-out kit

export function folderStatus(folder: Folder): PageStatus[] {
  return filledPages(folder).map((filled, i) => (AUTO_PAGES.has(i) ? "auto" : filled ? "filled" : "open"));
}

export function folderBarParts(folder: Folder, pages: number | null = null): string[] {
  const ready = folderStatus(folder).filter((s) => s !== "open").length;
  return [...(pages ? [UNLOCKS.pagesShort(pages)] : []), LIVE.bar(ready, RED_FOLDER_CONTENTS.length)];
}

function familyName(folder: Folder): string {
  const names = folder.people.map((p) => p.name.trim()).filter(Boolean);
  if (!names.length) return LIVE.familyFallback;
  const surnames = names.map((n) => n.split(/\s+/).slice(1).join(" ")).filter(Boolean);
  const surname = surnames[0];
  return surname && surnames.every((s) => s === surname) ? `The ${surname} household` : names.join(", ");
}

export function FolderLivePanel({ folder, check, market, pages = null }: { folder: Folder; check: HouseholdCheck; market: Market; pages?: number | null }) {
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
      <UnlockList items={[...unlocks(check, market), ...copiesUnlock(folder)]} pages={pages} />
    </Panel>
  );
}
