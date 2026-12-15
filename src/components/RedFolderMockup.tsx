import { cn } from "@/lib/utils";
import { useMarket, type Market } from "@/funnel/markets";

/**
 * A fictional family's Red Folder, rendered from the real PDF generator by
 * `npm run mockup` into public/mockup/: the Jansen family on A4 for NL and
 * the UK, the Smith family on US Letter (public/mockup/us/) for the US.
 * Three pages, fanned: page 1 in front, the supply list and the house page
 * behind.
 */
export interface MockupSet {
  pages: string[];
  width: number;
  height: number;
  family: string;
}

export function mockupFor(market: Market): MockupSet {
  const us = market.pdfFormat === "letter";
  return {
    pages: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `/mockup/${us ? "us/" : ""}page-${n}.webp`),
    width: 900,
    height: us ? 1165 : 1273,
    family: us ? "Smith" : "Jansen",
  };
}

export function RedFolderMockup({ className }: { className?: string }) {
  const set = mockupFor(useMarket());
  const ratio = `${set.width} / ${set.height}`;
  const sheet = "absolute inset-0 rounded-[3px] bg-white shadow-xl ring-1 ring-black/5 overflow-hidden";
  return (
    <figure className={cn("relative mx-auto", className)} style={{ aspectRatio: ratio }} aria-label={`Example Red Folder for the fictional ${set.family} family`}>
      <div className={cn(sheet, "translate-x-[14%] translate-y-[3%] rotate-[7deg]")} aria-hidden>
        <img src={set.pages[5]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={cn(sheet, "translate-x-[7%] rotate-[3deg]")} aria-hidden>
        <img src={set.pages[3]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={sheet}>
        <img
          src={set.pages[0]}
          alt="Page 1 of the Red Folder: emergency number, home address, out-of-area contact, meeting point, and each person's allergies and medication"
          width={set.width}
          height={set.height}
          fetchPriority="high"
          decoding="async"
          className="h-full w-full"
        />
      </div>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}
