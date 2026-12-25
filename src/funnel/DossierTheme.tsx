import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Screens that follow docs/DESIGN_SYSTEM.md: the landing pages, the funnel,
 * the organic pages and the legal pages a buyer reads. Legacy app screens
 * keep their old theme until they come back.
 */
const DOSSIER_PATHS = [
  /^\/(uk|us)?\/?$/,
  /^\/(start|result|folder|preview|success|unlock|pricing|privacy|terms|withdraw)\/?$/,
  /^\/continuity(\/.*)?$/,
  /^\/72-hour-kit-[a-z-]+\/?$/,
];

export function isDossierPath(pathname: string): boolean {
  return DOSSIER_PATHS.some((re) => re.test(pathname));
}

/** Puts the `dossier` class on <html> while a design-system screen is shown. */
export function DossierTheme() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("dossier", isDossierPath(pathname));
  }, [pathname]);
  return null;
}
