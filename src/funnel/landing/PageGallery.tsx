import { useMarket } from "../markets";
import { mockupFor } from "@/components/RedFolderMockup";
import { LANDING } from "../copy/en";

/** The red cover with its spine label, drawn in CSS (no image to load). */
function Cover({ family }: { family: string }) {
  return (
    <div className="relative flex aspect-[900/1273] flex-col items-center justify-center rounded-[3px] bg-dossier p-6 text-white shadow-[0_10px_18px_rgba(35,30,27,0.14)]">
      <div className="w-[72%] rounded-[2px] bg-paper-raised px-4 py-5 text-center text-ink">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-dossier-ink">{LANDING.coverSub}</p>
        <p className="mt-2 text-xl font-semibold leading-tight">{LANDING.coverLabel}</p>
        <p className="mt-2 text-xs text-ink-muted">The {family} household</p>
      </div>
      <p aria-hidden className="absolute bottom-4 left-0 right-0 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-white/80">
        Grab this first
      </p>
    </div>
  );
}

/**
 * "This is what you get": the cover and the 8 printed pages of a fictional
 * family. Desktop: a 4×2 grid beside the cover. Phones: a horizontal
 * scroll-snap row at 80vw, masked at its edges.
 */
export function PageGallery() {
  const market = useMarket();
  const set = mockupFor(market);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,3fr)] lg:items-start">
      <div className="mx-auto w-[62%] max-w-[260px] lg:w-full">
        <Cover family={set.family} />
      </div>
      <ol
        aria-label="The 8 printed pages"
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [mask-image:linear-gradient(to_right,transparent,#000_4%,#000_96%,transparent)] lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-x-5 lg:gap-y-8 lg:overflow-visible lg:px-0 lg:[mask-image:none]"
      >
        {set.pages.map((src, i) => (
          <li key={src} className="w-[80vw] max-w-[340px] shrink-0 snap-center lg:w-auto lg:max-w-none">
            <img
              src={src}
              alt={`${LANDING.pageCaptions[i]}, example page`}
              width={set.width}
              height={set.height}
              loading="lazy"
              decoding="async"
              className="w-full rounded-[2px] border border-rule bg-white"
            />
            <p className="mt-2 text-sm font-medium text-ink">{LANDING.pageCaptions[i]}</p>
            {i === 6 && <p className="mt-1 text-sm text-ink-muted">{LANDING.fridgeTest}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
