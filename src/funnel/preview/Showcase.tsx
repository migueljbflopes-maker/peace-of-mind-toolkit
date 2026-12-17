import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Folder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import type { Market } from "../markets/types";
import { buildRedFolderPreview, type PagePlan, type PlannedPage } from "../pdf/redFolderPdf";
import type { Recording } from "../pdf/record";
import { blurredCopy, loadPdfFonts, paintPage } from "./paintPage";
import { getThumb } from "../photoStore";
import { moneyPages, TABS, type MoneyTab } from "./moneyPages";
import { SHOWCASE } from "../copy/en";
import { cn } from "@/lib/utils";

/**
 * /preview's main piece: every real page of this household's Red Folder,
 * painted on canvases from the same drawing as the PDF (record and repaint,
 * owner decision 2026-12-16). Screen resolution, a PREVIEW mark across every
 * page, no download or print, and the lower part of the plain detail pages
 * softened. Built in this browser; nothing is sent.
 *
 * Lazily loaded with the PDF code, so the landing pages never carry it.
 */

/** The plain detail pages (01, 02, 05, 06): their lower part is softened. */
const softened = (p: PlannedPage) => p.kind === "core" && !["03", "04"].includes(p.badge);

const label = (p: PlannedPage) => (p.kind === "cover" ? SHOWCASE.cover : p.badge ? `${p.badge} · ${p.title}${p.continued ? SHOWCASE.continued : ""}` : p.title);

/**
 * The document photos of the appendix (2026-12-17), as 16 px blurs of their
 * thumbnails, read one at a time from this browser's IndexedDB. Only these
 * tiny copies ever reach the page's canvases.
 */
function useBlurredCopies(recording: Recording | undefined): Photos | undefined {
  const [photos, setPhotos] = useState<Photos>();
  useEffect(() => {
    if (!recording) return;
    const ids = [...new Set(recording.pages.flat().flatMap((op) => (op.kind === "image" ? [op.photoId] : [])))];
    if (!ids.length) return;
    let live = true;
    void (async () => {
      const out = new Map<string, CanvasImageSource>();
      for (const id of ids) {
        const thumb = await getThumb(id);
        if (!live) return;
        if (!thumb) continue;
        const url = URL.createObjectURL(new Blob([thumb.bytes], { type: thumb.type }));
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          out.set(id, blurredCopy(img, img.naturalWidth, img.naturalHeight));
        } catch {
          // The grey box with its mark stays.
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (live && out.size) setPhotos(out);
    })();
    return () => {
      live = false;
    };
  }, [recording]);
  return photos;
}

/** Largest canvas, in device pixels: about 110 dpi on A4, enough to read on screen, not to print cleanly. */
const MAX_PX = 900;

type Photos = ReadonlyMap<string, CanvasImageSource>;

function PageCanvas({ recording, index, width, className, photos }: { recording: Recording; index: number; width: number; className?: string; photos?: Photos }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || width <= 0) return;
    const ratio = Math.min(typeof window === "undefined" ? 1 : window.devicePixelRatio || 1, MAX_PX / width);
    paintPage(ref.current, recording, index, width, ratio, photos);
  }, [recording, index, width, photos]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none block select-none bg-white", className)} />;
}

export default function Showcase({
  folder,
  check,
  market,
  updatedAt,
  onPlan,
  onFail,
}: {
  folder: Folder;
  check: HouseholdCheck;
  market: Market;
  updatedAt: Date;
  onPlan?: (plan: PagePlan) => void;
  /** The pages could not be laid out in this browser: /preview falls back to its HTML page 1. */
  onFail?: () => void;
}) {
  const [built, setBuilt] = useState<{ recording: Recording; plan: PagePlan } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<MoneyTab>("fridge");
  const [page, setPage] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    let live = true;
    loadPdfFonts()
      .then(() => {
        // A browser that blocks canvas drawing (some privacy settings) gets the HTML page 1 instead.
        if (!document.createElement("canvas").getContext("2d")) throw new Error("no 2D canvas");
        return buildRedFolderPreview({ folder, check, market, updatedAt });
      })
      .then((result) => {
        if (!live) return;
        setBuilt(result);
        setPage(moneyPages(result.plan, "fridge")[0] ?? 1);
        onPlan?.(result.plan);
      })
      .catch(() => {
        if (!live) return;
        setFailed(true);
        onFail?.();
      });
    return () => {
      live = false;
    };
    // Built once per visit, from the answers stored on this device.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setWidth(Math.min(el.clientWidth, 640));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [built]);

  const plan = built?.plan;
  const photos = useBlurredCopies(built?.recording);
  const tabPages = useMemo(() => (plan ? moneyPages(plan, tab) : []), [plan, tab]);
  const total = plan?.pages.length ?? 0;
  const current = plan?.pages[page - 1];
  const go = (n: number) => total && setPage(Math.min(Math.max(n, 1), total));
  const touch = useRef<number | null>(null);
  const onTouchStart = (e: TouchEvent) => (touch.current = e.touches[0]?.clientX ?? null);
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    const end = e.changedTouches[0]?.clientX;
    touch.current = null;
    if (start == null || end == null || Math.abs(end - start) < 50) return;
    go(page + (end < start ? 1 : -1));
  };

  if (failed) return null;

  return (
    <section aria-label={SHOWCASE.label} className="w-full min-w-0">
      <div role="tablist" aria-label={SHOWCASE.tabsLabel} className="grid grid-cols-3 gap-px border border-ink bg-ink">
        {TABS.map((t) => {
          const selected = tab === t && !!current && tabPages.includes(current.n);
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={selected}
              disabled={!plan}
              onClick={() => {
                if (!plan) return;
                setTab(t);
                setPage(moneyPages(plan, t)[0] ?? 1);
              }}
              className={cn(
                "min-h-12 px-2 py-2 text-left text-[13px] font-semibold leading-4 md:px-3 md:text-sm",
                selected ? "bg-ink text-white" : "bg-paper-raised text-ink hover:bg-paper-sunk",
              )}
            >
              {SHOWCASE.tabs[t]}
            </button>
          );
        })}
      </div>

      <div ref={frame} className="relative mt-4 w-full">
        {!built || !current ? (
          <div role="status" className="flex aspect-[210/297] w-full max-w-[640px] items-center justify-center border border-rule bg-white text-sm text-ink-muted">
            {SHOWCASE.building}
          </div>
        ) : (
          <figure className="mx-auto w-full max-w-[640px]">
            {/* The overlay takes every touch and click: the canvas itself is never the target. */}
            <div
              className="relative select-none shadow-[0_1px_2px_rgba(0,0,0,0.08),0_8px_24px_rgba(0,0,0,0.10)]"
              onContextMenu={(e) => e.preventDefault()}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              data-testid="showcase-page"
              data-page={current.n}
            >
              <PageCanvas recording={built.recording} index={current.n - 1} width={width} photos={photos} />
              {softened(current) && (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-white/30 backdrop-blur-[3px]" data-testid="softened" />
              )}
              <div aria-hidden className="absolute inset-0" />
            </div>
            <figcaption className="mt-3 flex items-center justify-between gap-3">
              <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} aria-label={SHOWCASE.previous} className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-ink disabled:opacity-30">
                <ChevronLeft className="h-5 w-5" strokeWidth={1.75} />
              </button>
              <span className="min-w-0 flex-1 text-center">
                <span className="block truncate text-sm font-semibold text-ink">{label(current)}</span>
                <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-ink-muted">{SHOWCASE.pageOf(current.n, total)}</span>
              </span>
              <button type="button" onClick={() => go(page + 1)} disabled={page >= total} aria-label={SHOWCASE.next} className="flex h-11 w-11 items-center justify-center rounded-[4px] border border-ink disabled:opacity-30">
                <ChevronRight className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </figcaption>
          </figure>
        )}
      </div>

      {built && (
        <>
          <h3 className="mt-8 font-mono text-[11px] uppercase leading-4 tracking-[0.12em] text-ink-muted">{SHOWCASE.allPages(total)}</h3>
          <ol aria-label={SHOWCASE.allPagesLabel} className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-3">
            {built.plan.pages.map((p) => (
              <li key={p.n} className="shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => {
                    setPage(p.n);
                    const owner = TABS.find((t) => moneyPages(built.plan, t).includes(p.n));
                    if (owner) setTab(owner);
                  }}
                  aria-current={p.n === page ? "page" : undefined}
                  aria-label={SHOWCASE.thumbLabel(p.n, label(p))}
                  className={cn("block w-[92px] text-left", p.n === page ? "outline outline-2 outline-offset-2 outline-ink" : "opacity-90 hover:opacity-100")}
                >
                  <PageCanvas recording={built.recording} index={p.n - 1} width={92} className="border border-rule" photos={photos} />
                  <span className="mt-1.5 block truncate font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    {p.kind === "cover" ? SHOWCASE.cover : p.badge || p.title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-2 text-xs leading-5 text-ink-muted">{SHOWCASE.note}</p>
        </>
      )}
    </section>
  );
}
