import { MARKETS } from "@/funnel/markets/registry";
import { landingFaq } from "@/funnel/copy/en";
import { guideMetaByPath } from "@/funnel/copy/guides/meta";
import {
  ORIGIN,
  SEO_ROUTES,
  SITE_NAME,
  absoluteUrl,
  hreflangOf,
  normalisePath,
  ogLocaleOf,
  seoRouteFor,
  type SeoRoute,
} from "./routes";

/**
 * The <head> of a page, as data (SEO_MASTERPLAN S1.1, S1.5, S1.6). The same
 * tags are written into the prerendered HTML (renderHeadHtml) and applied in
 * the browser on client-side navigation (applyHead), so what a crawler reads
 * without JavaScript and what the app shows are one thing.
 *
 * No Product/Offer and no price in structured data: the price is not shown
 * on every landing (owner decision, 2026-12-16), and Google requires marked-up
 * prices to be visible. No return policy either.
 */

export interface HeadTag {
  tag: "meta" | "link" | "script";
  attrs: Record<string, string>;
  /** Text content, for <script type="application/ld+json">. */
  text?: string;
}

export interface Head {
  title: string;
  tags: HeadTag[];
}

export const DEFAULT_TITLE = "The Red Folder: your household's emergency plan, on paper | am-i-ready.com";
export const DEFAULT_DESCRIPTION =
  "Answer a few questions and print an 8-page emergency pack for your household: contacts, medication, meeting points and a 72-hour supply list. Works offline. Your answers stay on this device.";

const OG_IMAGE = { width: "1200", height: "628" };

function ogImageFor(route: SeoRoute | undefined): string {
  return `${ORIGIN}/og/${route?.market ?? "nl"}.jpg`;
}

function organization() {
  return {
    "@type": "Organization",
    "@id": `${ORIGIN}/#organization`,
    name: SITE_NAME,
    legalName: "Shire NL B.V.",
    url: `${ORIGIN}/`,
    logo: `${ORIGIN}/pwa-512x512.png`,
    email: "welcome@am-i-ready.com",
    address: { "@type": "PostalAddress", addressCountry: "NL" },
  };
}

function jsonLdFor(route: SeoRoute): object {
  const graph: object[] = [organization()];
  const url = absoluteUrl(route.path);
  const guide = route.guide ? guideMetaByPath(route.guide) : undefined;
  if (route.schema.includes("website")) {
    graph.push({
      "@type": "WebSite",
      "@id": `${ORIGIN}/#website`,
      name: SITE_NAME,
      url: `${ORIGIN}/`,
      inLanguage: "en",
      publisher: { "@id": `${ORIGIN}/#organization` },
    });
  }
  if (route.schema.includes("faq")) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      url,
      mainEntity: (guide?.faq ?? landingFaq(MARKETS[route.market])).map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }
  if (route.schema.includes("article")) {
    graph.push({
      "@type": "Article",
      "@id": `${url}#article`,
      headline: guide?.h1 ?? route.title,
      description: route.description,
      url,
      mainEntityOfPage: url,
      inLanguage: "en",
      image: ogImageFor(route),
      author: { "@id": `${ORIGIN}/#organization` },
      publisher: { "@id": `${ORIGIN}/#organization` },
      citation: (guide?.sources ?? MARKETS[route.market].sources).map((s) => s.href),
    });
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absoluteUrl(MARKETS[route.market].landingPath) },
        { "@type": "ListItem", position: 2, name: route.breadcrumb ?? route.title, item: url },
      ],
    });
  }
  return { "@context": "https://schema.org", "@graph": graph };
}

/** The head of any path; paths outside the registry are app screens and get noindex. */
export function headFor(pathname: string): Head {
  const route = seoRouteFor(pathname);
  const tags: HeadTag[] = [];
  const meta = (attrs: Record<string, string>) => tags.push({ tag: "meta", attrs });
  const link = (attrs: Record<string, string>) => tags.push({ tag: "link", attrs });

  if (!route) {
    meta({ name: "description", content: DEFAULT_DESCRIPTION });
    meta({ name: "robots", content: "noindex, follow" });
    meta({ property: "og:site_name", content: SITE_NAME });
    meta({ property: "og:title", content: DEFAULT_TITLE });
    meta({ property: "og:description", content: DEFAULT_DESCRIPTION });
    meta({ property: "og:image", content: ogImageFor(undefined) });
    meta({ name: "twitter:card", content: "summary_large_image" });
    return { title: DEFAULT_TITLE, tags };
  }

  const url = absoluteUrl(route.path);
  meta({ name: "description", content: route.description });
  meta({ name: "robots", content: "index, follow, max-image-preview:large" });
  link({ rel: "canonical", href: url });
  if (route.hreflangGroup) {
    const group = SEO_ROUTES.filter((r) => r.hreflangGroup === route.hreflangGroup);
    for (const alt of group) link({ rel: "alternate", hreflang: hreflangOf(alt.market), href: absoluteUrl(alt.path) });
    const xDefault = group.find((r) => r.path === "/") ?? group[0];
    link({ rel: "alternate", hreflang: "x-default", href: absoluteUrl(xDefault.path) });
  }
  meta({ property: "og:type", content: route.schema.includes("article") ? "article" : "website" });
  meta({ property: "og:site_name", content: SITE_NAME });
  meta({ property: "og:url", content: url });
  meta({ property: "og:title", content: route.title });
  meta({ property: "og:description", content: route.description });
  meta({ property: "og:locale", content: ogLocaleOf(route.market) });
  meta({ property: "og:image", content: ogImageFor(route) });
  meta({ property: "og:image:width", content: OG_IMAGE.width });
  meta({ property: "og:image:height", content: OG_IMAGE.height });
  meta({ name: "twitter:card", content: "summary_large_image" });
  meta({ name: "twitter:title", content: route.title });
  meta({ name: "twitter:description", content: route.description });
  meta({ name: "twitter:image", content: ogImageFor(route) });
  tags.push({ tag: "script", attrs: { type: "application/ld+json" }, text: JSON.stringify(jsonLdFor(route)) });
  return { title: route.title, tags };
}

/** The head as HTML for a crawler, marked so the browser can replace it on navigation. */
export function renderHeadHtml(pathname: string): string {
  const { title, tags } = headFor(pathname);
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = [`<title>${esc(title)}</title>`];
  for (const t of tags) {
    const attrs = Object.entries({ ...t.attrs, "data-seo": "" })
      .map(([k, v]) => (v === "" ? k : `${k}="${esc(v)}"`))
      .join(" ");
    if (t.tag === "script") {
      // JSON in a script: only "</" can end it early.
      lines.push(`<script ${attrs}>${(t.text ?? "").replace(/<\//g, "<\\/")}</script>`);
    } else {
      lines.push(`<${t.tag} ${attrs} />`);
    }
  }
  return lines.join("\n    ");
}

/** Replaces the page's SEO tags in the live document (client-side navigation). */
export function applyHead(pathname: string, doc: Document = document): void {
  const { title, tags } = headFor(normalisePath(pathname));
  doc.title = title;
  doc.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
  for (const t of tags) {
    const el = doc.createElement(t.tag);
    for (const [k, v] of Object.entries(t.attrs)) el.setAttribute(k, v);
    el.setAttribute("data-seo", "");
    if (t.text !== undefined) el.textContent = t.text;
    doc.head.appendChild(el);
  }
}
