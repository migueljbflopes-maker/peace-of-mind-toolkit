import { useEffect, useRef, useState } from "react";
import { emptyFolder } from "../folder";
import type { HouseholdCheck } from "../householdCheck";
import type { Market } from "../markets/types";
import { buildRedFolderPreview, type PagePlan } from "../pdf/redFolderPdf";
import type { Recording } from "../pdf/record";
import { loadPdfFonts, paintPage } from "../preview/paintPage";
import { BUILD } from "../copy/build";
import { mono } from "../landing/editorial";

/**
 * /build's pages: the household's real Red Folder, blank, repainted after
 * every answer from the same drawing as the PDF. Screen resolution with the
 * PREVIEW mark. The supply list stays sharp (its content is free on /); the
 * lower 55 % of every other page is blurred, as on /preview. Built in this
 * browser; nothing is sent. Loaded after the questions, with the PDF code.
 */

/** Largest canvas, in device pixels (as on /preview). */
const MAX_PX = 900;
const THUMB_PX = 150;
const isSupplyList = (page: PagePlan["pages"][number]) => page.kind === "core" && page.badge === "04";

function Canvas({ recording, index, width, sharp }: { recording: Recording; index: number; width: number; sharp: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current || width <= 0) return;
    paintPage(ref.current, recording, index, width, Math.min(window.devicePixelRatio || 1, MAX_PX / width), undefined, sharp);
  }, [recording, index, width, sharp]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none block !h-auto !w-full select-none bg-white" />;
}

export interface LivePagesProps {
  check: HouseholdCheck;
  market: Market;
  /** All four questions answered: every page is shown. */
  all: boolean;
  onPages: (n: number) => void;
  onFail: () => void;
}

export default function LivePages({ check, market, all, onPages, onFail }: LivePagesProps) {
  const [built, setBuilt] = useState<{ recording: Recording; plan: PagePlan } | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [width, setWidth] = useState(0);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    loadPdfFonts()
      .then(() => {
        if (!live) return;
        if (!document.createElement("canvas").getContext("2d")) throw new Error("no 2D canvas");
        const people = (check.adults ?? 1) + (check.children ?? 0);
        const next = buildRedFolderPreview({ folder: emptyFolder(people), check, market, updatedAt: new Date() });
        setBuilt(next);
        onPages(next.plan.pages.length);
      })
      .catch(() => live && onFail());
    return () => {
      live = false;
    };
  }, [check, market, onPages, onFail]);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.clientWidth));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const pages = built?.plan.pages ?? [];
  const supply = pages.findIndex(isSupplyList);
  // A changed answer can leave fewer pages than the one picked before.
  const index = all && picked !== null && picked < pages.length ? picked : Math.max(0, supply);
  const page = pages[index];

  return (
    <div>
      <figure>
        <div ref={frame} data-testid="live-page" data-page={page?.badge} className="aspect-[210/297] w-full overflow-hidden border border-rule-strong bg-white">
          {built && page ? (
            <Canvas recording={built.recording} index={index} width={width} sharp={isSupplyList(page)} />
          ) : (
            <p role="status" className="p-5 text-sm text-ink-muted">{BUILD.drawing}</p>
          )}
        </div>
        <figcaption className={`${mono} mt-3`}>{all && page ? BUILD.pageAlt(index + 1, page.title) : BUILD.pageCaption}</figcaption>
      </figure>
      {all && built && (
        <div className="mt-6">
          <h2 className="text-lg font-semibold leading-6 text-ink">{BUILD.pagesTitle}</h2>
          <p className="mt-1 text-sm leading-5 text-ink-muted">{BUILD.pagesHint}</p>
          <ul className="mt-3 grid grid-cols-4 gap-2 md:grid-cols-5" data-testid="page-thumbs">
            {pages.map((p, i) => (
              <li key={p.n}>
                <button
                  type="button"
                  aria-label={BUILD.pageAlt(p.n, p.title)}
                  aria-pressed={i === index}
                  onClick={() => {
                    setPicked(i);
                    frame.current?.scrollIntoView({ block: "nearest" });
                  }}
                  className={`block w-full overflow-hidden border bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${i === index ? "border-ink" : "border-rule-strong"}`}
                >
                  <Canvas recording={built.recording} index={i} width={THUMB_PX} sharp={isSupplyList(p)} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
