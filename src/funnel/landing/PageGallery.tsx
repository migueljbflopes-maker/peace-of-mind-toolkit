import { useMarket } from "../markets";
import { mockupFor } from "@/components/RedFolderMockup";
import { LANDING } from "../copy/en";
import { cn } from "@/lib/utils";
import { PAPER_SHADOW, RedCover } from "./MockupStack";

/**
 * "Inside the kit" (C15f): the red folder, then each printed page as
 * a filed sheet showing its top part, tagged INCLUDED · PAGE 01 to 06 and
 * BONUS for the extra sheets (`dutch` adds the two of the Netherlands). The public images are cut below their top
 * (C15c), so each card frames only that part. Desktop: cover beside a 4×2
 * grid. Phones: a horizontal scroll-snap row.
 */
export function PageGallery({ dutch = [] }: { dutch?: readonly { tag: string; caption: string }[] }) {
  const market = useMarket();
  const set = mockupFor(market);
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,3fr)] lg:items-start">
      <div className="relative mx-auto aspect-[900/1273] w-[56%] max-w-[240px] lg:mt-2 lg:w-full">
        <RedCover family={set.family} />
      </div>
      <ol
        aria-label="The printed sections"
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-x-5 lg:gap-y-10 lg:overflow-visible lg:px-0"
      >
        {[...set.pages, ...(set.dutch?.pages.slice(0, dutch.length) ?? [])].map((src, i) => {
          const bonus = i >= 6;
          const tag = i < 8 ? LANDING.pageTags[i] : dutch[i - 8].tag;
          const caption = i < 8 ? LANDING.pageCaptions[i] : dutch[i - 8].caption;
          return (
            <li key={src} className="w-[72vw] max-w-[300px] shrink-0 snap-start lg:w-auto lg:max-w-none">
              <p className={cn("mb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] tabular-nums", bonus ? "text-dossier-ink" : "text-ink-muted")}>
                {tag}
              </p>
              <div className="relative aspect-[16/9] overflow-hidden rounded-[1px] bg-white" style={{ boxShadow: PAPER_SHADOW }}>
                <img
                  src={src}
                  alt={`${caption}, example page`}
                  width={set.width}
                  height={set.height}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-x-0 top-0 w-full"
                />
                <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-b from-white/0 to-white" />
              </div>
              <p className="mt-3 text-[15px] font-medium leading-5 text-ink">{caption.replace(/^(Page \d|Bonus \d) — /, "")}</p>
              {i === 6 && <p className="mt-1 text-sm leading-5 text-ink-muted">{LANDING.fridgeTest}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
