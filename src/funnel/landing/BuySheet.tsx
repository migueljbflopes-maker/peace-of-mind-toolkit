import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { OFFER } from "../copy/offer";
import { BuyBox, type BuyFrom } from "./BuyBox";

/**
 * The payment panel every buy button opens: price and payment in
 * one place, a bottom sheet on phones. The browser's own <dialog> keeps the
 * focus inside, closes on Escape and gives the focus back.
 */
export function BuySheet({ open, onClose, from = "landing", text = OFFER.sheetText }: { open: boolean; onClose: () => void; from?: BuyFrom; text?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, [open]);

  if (!open) return null;
  return (
    <dialog
      ref={dialog}
      aria-labelledby="buy-sheet-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto border-t border-ink bg-paper p-0 text-ink backdrop:bg-black/60 md:m-auto md:max-w-[480px] md:rounded-[4px] md:border"
    >
      <div className="p-4 pb-[max(16px,env(safe-area-inset-bottom))] md:p-6">
        <div className="mb-3 flex items-start justify-between gap-4">
          <div>
            <h2 id="buy-sheet-title" className="text-[22px] font-semibold leading-7 tracking-[-0.01em]">
              {OFFER.sheetTitle}
            </h2>
            <p className="mt-0.5 text-sm leading-5 text-ink-muted">{text}</p>
          </div>
          <button
            type="button"
            aria-label={OFFER.close}
            onClick={() => dialog.current?.close()}
            className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
          >
            <X className="h-5 w-5" strokeWidth={1.75} />
          </button>
        </div>
        <BuyBox sheet from={from} />
      </div>
    </dialog>
  );
}
