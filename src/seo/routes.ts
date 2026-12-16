import type { MarketId } from "@/funnel/markets/types";
import { CONTINUITY_PATH, KIT_NL_PATH } from "@/funnel/paths";

/**
 * SEO registry (SEO_MASTERPLAN S1.1). The one source for every public page's
 * <head>, for the prerendered HTML (scripts/prerender.mjs), for sitemap.xml
 * and for public/_redirects. A route that is not listed here is served as
 * the app shell and carries `noindex` (see `robotsFor`).
 */

export const ORIGIN = "https://am-i-ready.com";
export const SITE_NAME = "am-i-ready.com";

export interface SeoRoute {
  path: string;
  /** Market whose content the page shows; decides og:locale and og:image. */
  market: MarketId;
  title: string;
  description: string;
  /** Pages that are alternates of each other share a group (hreflang). */
  hreflangGroup?: "landing";
  /** Structured data types to emit (see src/seo/head.ts). */
  schema: ("website" | "faq" | "article")[];
  /** Article/breadcrumb label, for guides. */
  breadcrumb?: string;
  sitemap: { priority: number; changefreq: "weekly" | "monthly" | "yearly" };
  /** Repository files whose last commit date is the page's lastmod. */
  sources: string[];
}

const LANDING_SOURCES = ["src/funnel/landing", "src/funnel/copy/en.ts", "src/funnel/markets"];

export const SEO_ROUTES: SeoRoute[] = [
  {
    path: "/",
    market: "nl",
    title: "Household emergency plan for the Netherlands, on paper",
    description:
      "Answer six questions, then fill in an 8-page printable emergency pack: contacts, medication, meeting points and a 72-hour supply list in litres. Works offline. Your answers stay on this device.",
    hreflangGroup: "landing",
    schema: ["website", "faq"],
    sitemap: { priority: 1, changefreq: "weekly" },
    sources: LANDING_SOURCES,
  },
  {
    path: "/uk",
    market: "uk",
    title: "Household emergency plan (UK): fill it in, print it",
    description:
      "Your household's emergency plan on A4 in 10 minutes: contacts, medication, meeting points and a 3-day water list in litres, following UK Be Ready guidance. Works offline. Answers stay on your device.",
    hreflangGroup: "landing",
    schema: ["faq"],
    sitemap: { priority: 1, changefreq: "weekly" },
    sources: LANDING_SOURCES,
  },
  {
    path: "/us",
    market: "us",
    title: "Family emergency binder you fill in once and print",
    description:
      "Your family's emergency plan on US Letter in 10 minutes: contacts, medication, meeting points and a 72-hour supply list in gallons, following Ready.gov. Works offline. Answers stay on your device.",
    hreflangGroup: "landing",
    schema: ["faq"],
    sitemap: { priority: 1, changefreq: "weekly" },
    sources: LANDING_SOURCES,
  },
  {
    path: KIT_NL_PATH,
    market: "nl",
    title: "Noodpakket list in English: the Dutch 72-hour kit",
    description:
      "The Dutch government's 72-hour emergency kit list (Denk Vooruit), summarised in English, with the official water rule and links to the sources.",
    schema: ["article"],
    breadcrumb: "72-hour kit in the Netherlands",
    sitemap: { priority: 0.8, changefreq: "monthly" },
    sources: ["src/funnel/organic/KitNlPage.tsx", "src/funnel/copy/en.ts", "src/funnel/markets/nl.ts"],
  },
  {
    path: CONTINUITY_PATH,
    market: "nl",
    title: "Keeping your Red Folder current | am-i-ready.com",
    description:
      "A yearly check that your Red Folder is still right, and a short notice to the people you choose if you stop responding for months. Not live yet: join the waitlist.",
    schema: [],
    sitemap: { priority: 0.4, changefreq: "monthly" },
    sources: ["src/funnel/organic/ContinuityPage.tsx", "src/funnel/copy/en.ts"],
  },
  {
    path: "/privacy",
    market: "nl",
    title: "Privacy policy | am-i-ready.com",
    description: "What am-i-ready.com stores, what stays on your device, and who processes it. Operated by Shire NL B.V. in the Netherlands.",
    schema: [],
    sitemap: { priority: 0.2, changefreq: "yearly" },
    sources: ["src/pages/Privacy.tsx"],
  },
  {
    path: "/terms",
    market: "nl",
    title: "Terms of service | am-i-ready.com",
    description: "The terms for using am-i-ready.com and buying the Red Folder PDF.",
    schema: [],
    sitemap: { priority: 0.2, changefreq: "yearly" },
    sources: ["src/pages/Terms.tsx"],
  },
];

/**
 * Routes the React app answers that have no page of their own for search:
 * they are rewritten to the app shell (`/app.html`, noindex) by
 * public/_redirects. Patterns use the Cloudflare Pages `*` splat.
 */
export const APP_ROUTES: string[] = [
  "/start",
  "/result",
  "/folder",
  "/preview",
  "/success",
  "/unlock",
  "/continuity/waitlist",
  "/login",
  "/auth/callback",
  "/dashboard",
  "/claim",
  "/purchase-success",
  "/riskfunnel",
  "/pricing",
  "/library",
  "/tips",
  "/toolkit",
  "/tools/*",
  "/premium/*",
  "/panic",
  "/panic/*",
  "/admin",
  "/admin/*",
];

const MARKET_HREFLANG: Record<MarketId, string> = { nl: "en-NL", uk: "en-GB", us: "en-US" };
const MARKET_OG_LOCALE: Record<MarketId, string> = { nl: "en_NL", uk: "en_GB", us: "en_US" };

export function hreflangOf(market: MarketId): string {
  return MARKET_HREFLANG[market];
}

export function ogLocaleOf(market: MarketId): string {
  return MARKET_OG_LOCALE[market];
}

/** "/uk/" and "/UK" are the same page as "/uk". */
export function normalisePath(pathname: string): string {
  const p = pathname.replace(/\/+$/, "") || "/";
  return p === "/" ? p : p.toLowerCase();
}

export function seoRouteFor(pathname: string): SeoRoute | undefined {
  const p = normalisePath(pathname);
  return SEO_ROUTES.find((r) => r.path === p);
}

export function absoluteUrl(path: string): string {
  return path === "/" ? `${ORIGIN}/` : `${ORIGIN}${path}`;
}

/** The file the prerender writes a route to; flat files keep URLs slash-free on Cloudflare Pages. */
export function prerenderFileFor(path: string): string {
  return path === "/" ? "index.html" : `${path.slice(1)}.html`;
}
