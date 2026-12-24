import { lazy, type ComponentType } from "react";

import LandingPage from "./LandingPage";

/**
 * The pay-first landing is a chunk of its own, so the first script every page
 * shares stays within its budget (e2e/preview-lazy.spec.ts). On / it is
 * fetched before the first render (src/main.tsx), so the prerendered page is
 * replaced by the same page and never by a spinner.
 */
let Loaded: ComponentType | null = null;

export function setOfferLanding(component: ComponentType) {
  Loaded = component;
}

export const loadOfferLanding = () =>
  import("./OfferLanding").then((m) => {
    Loaded = m.default;
    return m;
  });

// If the chunk cannot be fetched at all, the build-first page (already here) still sells.
const LazyOffer = lazy(() => loadOfferLanding().catch(() => ({ default: LandingPage })));

export function OfferLandingRoute() {
  const Page = Loaded ?? LazyOffer;
  return <Page />;
}
