import { cn } from "@/lib/utils";
import { useMarket } from "../markets";
import { mockupFor } from "@/components/RedFolderMockup";

const PAGE_ONE_ALT =
  "Page 1 of the Red Folder: emergency number, home address, out-of-area contact, meeting point, and each person's allergies and medication";

/**
 * The hero's printed pages (launch spec, C13): page 1 in front at −2°,
 * page 2 behind it and the fridge sheet peeking out. No red cover here: in
 * the hero the call to action is the only red fill.
 */
export function MockupStack({ className }: { className?: string }) {
  const set = mockupFor(useMarket());
  const ratio = `${set.width} / ${set.height}`;
  const sheet = "absolute inset-0 overflow-hidden rounded-[2px] bg-white";
  return (
    <figure
      className={cn("relative mx-auto drop-shadow-[0_10px_18px_rgba(35,30,27,0.14)]", className)}
      style={{ aspectRatio: ratio }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <div className={cn(sheet, "translate-x-[40px] -translate-y-[40px] rotate-[3deg]")} aria-hidden>
        <img src={set.pages[6]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={cn(sheet, "translate-x-[24px] translate-y-[12px] rotate-[1deg]")} aria-hidden>
        <img src={set.pages[1]} alt="" width={set.width} height={set.height} loading="lazy" decoding="async" className="h-full w-full" />
      </div>
      <div className={cn(sheet, "-rotate-2")}>
        <img
          src={set.pages[0]}
          alt={PAGE_ONE_ALT}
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

/** Phones: the top of page 1 in a 210 px strip, its edges masked into the paper. */
export function MockupStrip({ className }: { className?: string }) {
  const set = mockupFor(useMarket());
  return (
    <figure
      className={cn("relative h-[210px] overflow-hidden", className)}
      style={{ maskImage: "linear-gradient(to bottom, #000 70%, transparent), linear-gradient(to right, transparent, #000 8%, #000 92%, transparent)", maskComposite: "intersect", WebkitMaskComposite: "source-in" }}
      aria-label={`Example Red Folder for the fictional ${set.family} family`}
    >
      <img
        src={set.pages[0]}
        alt={PAGE_ONE_ALT}
        width={set.width}
        height={set.height}
        fetchPriority="high"
        decoding="async"
        className="mx-auto mt-3 w-[86%] -rotate-2 rounded-[2px] bg-white shadow-[0_6px_14px_rgba(35,30,27,0.12)]"
      />
    </figure>
  );
}
