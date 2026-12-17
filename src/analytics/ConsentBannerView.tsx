import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { adsConversionId, setAdsConsent } from "./googleAds";

/**
 * The banner itself, in its own chunk: the landing's first script carries
 * only the check of whether to show it (ConsentBanner.tsx).
 */
export default function ConsentBannerView({ onAnswer }: { onAnswer: () => void }) {
  const ref = useRef<HTMLElement>(null);

  // The space it takes is added below the page, so it never covers a button.
  useEffect(() => {
    if (!ref.current) return;
    const previous = document.body.style.paddingBottom;
    document.body.style.paddingBottom = `${ref.current.offsetHeight}px`;
    return () => {
      document.body.style.paddingBottom = previous;
    };
  }, []);

  const google = !!adsConversionId();
  const choose = (granted: boolean) => {
    setAdsConsent(granted ? "granted" : "denied");
    onAnswer();
  };
  const button =
    "min-h-11 flex-1 rounded-[2px] border border-ink bg-paper px-4 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:flex-none";

  return (
    <section
      ref={ref}
      role="region"
      aria-label="Ad measurement"
      data-testid="consent-banner"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-rule bg-paper-raised text-ink print:hidden"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:gap-8 md:px-8 md:py-3">
        <div className="flex-1">
          <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted">Ad measurement · optional</p>
          <p className="mt-1 max-w-[96ch] text-[15px] leading-[1.5] md:text-[14px]">
            May we tell {google ? "Meta and Google" : "Meta"} when a visit from our ads reaches the preview, the checkout or a
            purchase? Our server sends it with your IP address, browser type and a random id kept here for 30 days;{" "}
            {google ? "Google's tag also sets a cookie. " : "no Meta script runs on this page. "}Your answers, photos and Red
            Folder never leave this device.{" "}
            <Link to="/privacy" className="underline underline-offset-4">
              Privacy
            </Link>
          </p>
        </div>
        <div className="flex gap-3">
          <button type="button" className={button} onClick={() => choose(false)}>
            Essential only
          </button>
          <button type="button" className={button} onClick={() => choose(true)}>
            Allow ad measurement
          </button>
        </div>
      </div>
    </section>
  );
}
