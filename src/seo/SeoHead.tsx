import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyHead } from "./head";

/** Keeps <head> (title, canonical, hreflang, robots, OG, JSON-LD) in step with the route. */
export function SeoHead() {
  const { pathname } = useLocation();
  useLayoutEffect(() => applyHead(pathname), [pathname]);
  return null;
}
