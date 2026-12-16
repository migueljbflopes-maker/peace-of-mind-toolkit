import { cn } from "@/lib/utils";
import type { Angle } from "@/analytics/angle";
import { useMarket } from "../markets";
import { mockupFor, type MockupSet } from "@/components/RedFolderMockup";
import { LANDING } from "../copy/en";

const PAGE_ONE_ALT =
  "Page 1 of the Red Folder: emergency number, home address, out-of-area contact, meeting point, and each person's allergies and medication";
const FRIDGE_ALT =
  "The fridge sheet of the Red Folder: home address, emergency number, each person's allergies and medication, and who to call first";

/** What the hero puts in front, and what peeks out behind (C15e message match). */
function heroPages(set: MockupSet, angle: Angle | null) {
  if (angle === "fridge") return { front: set.fridgeHero, alt: FRIDGE_ALT, behind: [set.pages[0], set.pages[7]] };
  if (angle === "blackout") return { front: set.pages[0], alt: PAGE_ONE_ALT, behind: [set.pages[1], set.pages[1]] };
  return { front: set.pages[0], alt: PAGE_ONE_ALT, behind: [set.pages[6], set.pages[1]] };
}

/** ?angle=kit: the 8 pages as a numbered contact sheet. */
function KitSheet({ set, className }: { set: MockupSet; className?: string }) {
  return (
    <figure className={cn("mx-auto", className)} aria-label={`The 8 printable pages, example for the fictional ${set.family} family`}>
      <ol className="grid grid-cols-4 gap-2 md:gap-3">
        {set.pages.map((src, i) => (
          <li key={src} className="relative">
            <img
              src={src}
              alt={i === 0 ? PAGE_ONE_ALT : `${LANDING.pageCaptions[i]}, example page`}
              width={set.width}
              height={set.height}
              fetchPriority={i === 0 ? "high" : undefined}
              loading={i === 0 ? undefined : "lazy"}
              decoding="async"
              className="w-full rounded-[2px] border border-rule bg-white"
            />
            <span className="absolute bottom-1 left-1 bg-paper/90 px-1 font-mono text-[10px] tabular-nums text-ink">{String(i + 1).padStart(2, "0")}</span>
          </li>
        ))}
      </ol>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}

/**
 * The hero's printed pages (launch spec, C13): one page in front at −2°,
 * two behind it. No red cover here: in the hero the call to action is the
 * only red fill. ?angle= changes which pages lead (C15e).
 */
export function MockupStack({ className, angle = null }: { className?: string; angle?: Angle | null }) {
  const set = mockupFor(useMarket());
  if (angle === "kit") return <KitSheet set={set} className={cn(className, "w-full max-w-[520px]")} />;
  const { front, alt, behind } = heroPages(set, angle);
  const ratio = `${set.width} / ${set.height}`;
  const sheet = "absolute inset-0 overflow-hidden rounded-[2px] bg-white";
  return (
    <figure
      className={cn("relative mx-auto drop-shadow-[0_10px_18px_rgba(35,30,27,0.14)]", className)}
      style={{ aspectRatio: ratio }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <div className={cn(sheet, angle === "blackout" ? "translate-x-[56px] -translate-y-[8px] rotate-[4deg]" : "translate-x-[40px] -translate-y-[40px] rotate-[3deg]")} aria-hidden>
        <img src={behind[0]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      {angle !== "blackout" && (
        <div className={cn(sheet, "translate-x-[24px] translate-y-[12px] rotate-[1deg]")} aria-hidden>
          <img src={behind[1]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
        </div>
      )}
      <div className={cn(sheet, "-rotate-2")}>
        <img src={front} alt={alt} width={set.width} height={set.height} fetchPriority="high" decoding="async" className="h-full w-full" />
      </div>
      <figcaption className="sr-only">Example with fictional data. Your folder holds your own answers.</figcaption>
    </figure>
  );
}

/** Phones: the top of the lead page in a 210 px strip, its edges masked into the paper. */
export function MockupStrip({ className, angle = null }: { className?: string; angle?: Angle | null }) {
  const set = mockupFor(useMarket());
  if (angle === "kit") return <KitSheet set={set} className={className} />;
  const { front, alt } = heroPages(set, angle);
  return (
    <figure
      className={cn("relative h-[210px] overflow-hidden", className)}
      style={{ maskImage: "linear-gradient(to bottom, #000 70%, transparent), linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)", maskComposite: "intersect", WebkitMaskComposite: "source-in" }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <img
        src={front}
        alt={alt}
        width={set.width}
        height={set.height}
        fetchPriority="high"
        decoding="async"
        className="mx-auto mt-3 w-[86%] -rotate-2 rounded-[2px] bg-white shadow-[0_6px_14px_rgba(35,30,27,0.12)]"
      />
    </figure>
  );
}
