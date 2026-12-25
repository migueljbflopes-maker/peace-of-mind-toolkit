import { lazy, type ComponentType } from "react";
import { useLocation } from "react-router-dom";

import LandingPage from "./LandingPage";

/**
 * The two Dutch selling pages, / and /build, are chunks of their own, so the
 * first script every page shares stays within its budget
 * (e2e/preview-lazy.spec.ts). Each is fetched before the first render
 * (src/main.tsx), so the prerendered page is replaced by the same page and
 * never by a spinner.
 */
type Page = ComponentType;
const pages: Record<string, () => Promise<{ default: Page }>> = {
  "/": () => import("./OfferLanding"),
  "/build": () => import("../build/BuilderPage"),
};
const loaded: Record<string, Page> = {};

export function setOfferPage(path: string, component: Page) {
  loaded[path] = component;
}

export const loadOfferLanding = (path: string) =>
  pages[path]?.().then((m) => {
    loaded[path] = m.default;
    return m;
  });

// If the chunk cannot be fetched at all, the build-first page (already here) still sells.
const lazyPage = (path: string) => lazy(() => pages[path]().catch(() => ({ default: LandingPage })));
const LAZY: Record<string, Page> = { "/": lazyPage("/"), "/build": lazyPage("/build") };

export function OfferLandingRoute() {
  const path = useLocation().pathname.startsWith("/build") ? "/build" : "/";
  const Page = loaded[path] ?? LAZY[path];
  return <Page />;
}
