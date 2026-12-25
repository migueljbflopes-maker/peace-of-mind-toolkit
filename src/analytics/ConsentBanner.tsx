import { lazy, Suspense, useState } from "react";
import { useLocation } from "react-router-dom";
import { PREVIEW_PATH } from "@/funnel/paths";
import { adConsent } from "./attribution";
import { adsConversionId } from "./googleAds";

const ConsentBannerView = lazy(() => import("./ConsentBannerView"));

/** The pages where the question is asked: the landings, /build and /preview. Never /start, /folder or /success. */
export const BANNER_PATHS = ["/", "/uk", "/us", "/build", PREVIEW_PATH] as const;

/** Whether this build measures ads at all: Meta through our server (VITE_AD_MEASUREMENT=on), or Google Ads. */
export function adMeasurementConfigured(flag: string | undefined = import.meta.env.VITE_AD_MEASUREMENT): boolean {
  return flag?.trim() === "on" || !!adsConversionId();
}

/**
 * The one consent question (docs/data-inventory.md 1). Two answers with the
 * same weight, nothing preselected, no overlay: the page stays usable while
 * it is open. Without an answer nothing is stored and nothing is sent to an
 * ad platform. Plausible needs no consent: it sets no cookie.
 */
export function ConsentBanner() {
  const { pathname } = useLocation();
  const [answered, setAnswered] = useState(() => adConsent() !== null);
  const open = !answered && adMeasurementConfigured() && (BANNER_PATHS as readonly string[]).includes(pathname);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <ConsentBannerView onAnswer={() => setAnswered(true)} />
    </Suspense>
  );
}
