import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server";
import { Route, Routes } from "react-router-dom";
import { LocaleProvider } from "@/i18n";
import { TooltipProvider } from "@/components/ui/tooltip";
import { FORCED_LOCALE } from "@/config/flags";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import GuidePage from "./funnel/organic/GuideLayout";
import { GUIDES } from "./funnel/copy/guides";
import ContinuityPage from "./funnel/organic/ContinuityPage";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import { CONTINUITY_PATH } from "./funnel/paths";
import OfferLanding from "./funnel/landing/OfferLanding";
import BuilderPage from "./funnel/build/BuilderPage";
import { setOfferPage } from "./funnel/landing/offerRoute";

// renderToString cannot wait for a lazy chunk.
setOfferPage("/", OfferLanding);
setOfferPage("/build", BuilderPage);

/**
 * Server-side render of the public pages, used only at build time by
 * scripts/prerender.mjs (SEO_MASTERPLAN S1.3). It is not a server: nothing
 * here runs in production. The browser still starts the app with
 * createRoot(), which replaces this markup with the same markup.
 *
 * Keep the routes in step with src/App.tsx and src/seo/routes.ts; the SEO
 * unit test checks that every registered route renders an <h1>.
 */

export { SEO_ROUTES, APP_ROUTES, ORIGIN, absoluteUrl, hreflangOf, prerenderFileFor } from "./seo/routes";
export { renderHeadHtml } from "./seo/head";

export function render(path: string): string {
  return renderToString(
    <LocaleProvider forceLocale={FORCED_LOCALE}>
      <TooltipProvider>
        <StaticRouter location={path}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/uk" element={<Index />} />
            <Route path="/us" element={<Index />} />
            <Route path="/build" element={<Index />} />
            {GUIDES.map((g) => (
              <Route key={g.path} path={g.path} element={<GuidePage />} />
            ))}
            <Route path={CONTINUITY_PATH} element={<ContinuityPage />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </StaticRouter>
      </TooltipProvider>
    </LocaleProvider>,
  );
}
