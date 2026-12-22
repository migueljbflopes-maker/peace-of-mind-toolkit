import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { adsConversionId, setAdsConsent } from "./googleAds";

/**
 * The banner itself, in its own chunk: the landing's first script carries
 * only the check of whether to show it (ConsentBanner.tsx).
 */
export default function ConsentBannerView({ onAnswer }: { onAnswer: () => void }) {
  const ref = useRef<HTMLElement>(null);

  // The space it takes is added below the page, so the page's end is never
  // under it; it grows when "What we send" is opened.
  useEffect(() => {
    const banner = ref.current;
    if (!banner) return;
    const previous = document.body.style.paddingBottom;
    const reserve = () => {
      document.body.style.paddingBottom = `${banner.offsetHeight}px`;
    };
    reserve();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reserve);
    observer?.observe(banner);
    return () => {
      observer?.disconnect();
      document.body.style.paddingBottom = previous;
    };
  }, []);

  const google = !!adsConversionId();
  const choose = (granted: boolean) => {
    setAdsConsent(granted ? "granted" : "denied");
    onAnswer();
  };
  const button =
    "min-h-11 flex-1 rounded-[2px] border border-ink bg-paper px-2 text-[14px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink sm:flex-none sm:px-4";

  return (
    <section
      ref={ref}
      role="region"
      aria-label="Ad measurement"
      data-testid="consent-banner"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-rule bg-paper-raised text-ink print:hidden"
    >
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-8 md:px-8">
        <div className="flex-1 text-[14px] leading-5">
          <p>
            Optional: may we tell {google ? "Meta and Google" : "Meta"} when a visit from our ads reaches the preview, the checkout
            or a purchase? It uses a random id kept here for 30 days{google ? ", and Google's tag sets a cookie" : ""}.
          </p>
          {/* Layered notice: the question stays short enough to leave the landing's button in view on a phone. */}
          <div className="flex items-start gap-5">
            <details className="open:flex-1">
              <summary className="inline-flex min-h-6 cursor-pointer items-center underline underline-offset-4">What we send</summary>
              <p className="max-w-[96ch] pb-1">
                Our server sends the visit with your IP address, browser type, the random id and the id of the ad click. A
                purchase adds your email and country, scrambled (hashed).{google ? "" : " No Meta script runs on this page."} Your
                answers, photos and Red Folder never leave this device.
              </p>
            </details>
            <Link to="/privacy" className="inline-flex min-h-6 items-center underline underline-offset-4">
              Privacy
            </Link>
          </div>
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
