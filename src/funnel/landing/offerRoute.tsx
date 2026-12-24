import { lazy, type ComponentType } from "react";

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

const LazyOffer = lazy(loadOfferLanding);

export function OfferLandingRoute() {
  const Page = Loaded ?? LazyOffer;
  return <Page />;
}
