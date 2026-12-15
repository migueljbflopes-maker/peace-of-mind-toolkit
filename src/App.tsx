import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { LocaleProvider } from "@/i18n";
import { AuthProvider } from "@/contexts/AuthContext";
import { EntitlementsProvider } from "@/contexts/EntitlementsContext";
import { VaultKeyProvider } from "@/contexts/VaultKeyContext";
import { MasterKeyGate } from "@/components/security/MasterKeyGate";
import { lazy, Suspense } from "react";
import { usePageTracking } from "@/hooks/usePageTracking";
import { ConsentBanner } from "@/analytics/ConsentBanner";
import { DossierTheme } from "@/funnel/DossierTheme";
import ScrollToTop from "./components/ScrollToTop";
import { FLAGS, FORCED_LOCALE } from "@/config/flags";

// Eagerly loaded: the landing pages. Everything else loads on demand, so
// the landing's first download stays small (C15, Lighthouse mobile >= 80).
import Index from "./pages/Index";
const Pricing = lazy(() => import("./pages/Pricing"));
const Library = lazy(() => import("./pages/Library"));
const Tips = lazy(() => import("./pages/Tips"));
const RiskCalculator = lazy(() => import("./pages/RiskCalculator"));
const SuppliesPlanner = lazy(() => import("./pages/SuppliesPlanner"));
const Auth = lazy(() => import("./pages/Auth"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const Dashboard = lazy(() => import("./pages/Dashboard"));

import NotFound from "./pages/NotFound";
const StartPage = lazy(() => import("./funnel/pages/StartPage"));
const ResultPage = lazy(() => import("./funnel/pages/ResultPage"));
const FolderPage = lazy(() => import("./funnel/pages/FolderPage"));
const PreviewPage = lazy(() => import("./funnel/pages/PreviewPage"));
const SuccessPage = lazy(() => import("./funnel/pages/SuccessPage"));
const UnlockPage = lazy(() => import("./funnel/pages/SuccessPage").then((m) => ({ default: m.UnlockPage })));
import { CONTINUITY_PATH, FOLDER_PATH, KIT_NL_PATH, PREVIEW_PATH, RESULT_PATH, START_PATH, SUCCESS_PATH, UNLOCK_PATH, WAITLIST_PATH } from "./funnel/paths";
const ContinuityPage = lazy(() => import("./funnel/organic/ContinuityPage"));
const WaitlistPage = lazy(() => import("./funnel/organic/ContinuityPage").then((m) => ({ default: m.WaitlistPage })));
const KitNlPage = lazy(() => import("./funnel/organic/KitNlPage"));

// Lazy loaded: less-visited routes
const Vault = lazy(() => import("./pages/premium/Vault"));
const Plans = lazy(() => import("./pages/premium/Plans"));
const PlansWizard = lazy(() => import("./pages/premium/PlansWizard"));
const RedFolder = lazy(() => import("./pages/premium/RedFolder"));
const Backup = lazy(() => import("./pages/premium/Backup"));
const Onboarding = lazy(() => import("./pages/premium/Onboarding"));
const RiskAssessment = lazy(() => import("./pages/premium/RiskAssessment"));
const Panic = lazy(() => import("./pages/Panic"));
const PanicSetup = lazy(() => import("./pages/panic/Setup"));
const PanicTest = lazy(() => import("./pages/panic/Test"));
const PanicHistory = lazy(() => import("./pages/panic/History"));
const RiskFunnel = lazy(() => import("./pages/riskFunnel/RiskFunnel"));
const PurchaseSuccess = lazy(() => import("./pages/PurchaseSuccess"));
const Claim = lazy(() => import("./pages/Claim"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const AdminIndex = lazy(() => import("./pages/admin/Index"));
const AdminUsers = lazy(() => import("./pages/admin/Users"));
const AdminAnalytics = lazy(() => import("./pages/admin/Analytics"));
const AdminFeatures = lazy(() => import("./pages/admin/Features"));
const AdminEmails = lazy(() => import("./pages/admin/Emails"));
const AdminPrompts = lazy(() => import("./pages/admin/Prompts"));

// DEV-only: Lazy load AuthDebugPanel
const AuthDebugPanel = import.meta.env.DEV 
  ? lazy(() => import("./components/AuthDebugPanel"))
  : null;

/**
 * A route of a module switched off in src/config/flags.ts answers with the
 * not-found page. The module's code stays; only the way in is closed.
 */
function gated(on: boolean, element: React.ReactNode) {
  return on ? element : <NotFound />;
}

// Page tracking wrapper
function PageTracker({ children }: { children: React.ReactNode }) {
  usePageTracking();
  return <>{children}</>;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Suspense fallback for lazy routes
function LazyFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <LocaleProvider forceLocale={FORCED_LOCALE}>
      <AuthProvider>
        <EntitlementsProvider>
          <VaultKeyProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <ConsentBanner />
              <BrowserRouter>
                <PageTracker>
                <DossierTheme />
                <ScrollToTop />
                <Suspense fallback={<LazyFallback />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/uk" element={<Index />} />
                <Route path="/us" element={<Index />} />
                <Route path="/pricing" element={<Pricing />} />
                <Route path="/library" element={<Library />} />
                <Route path="/tips" element={<Tips />} />
                <Route path={START_PATH} element={<StartPage />} />
                <Route path={RESULT_PATH} element={<ResultPage />} />
                <Route path={FOLDER_PATH} element={<FolderPage />} />
                <Route path={PREVIEW_PATH} element={<PreviewPage />} />
                <Route path={SUCCESS_PATH} element={<SuccessPage />} />
                <Route path={UNLOCK_PATH} element={<UnlockPage />} />
                <Route path={CONTINUITY_PATH} element={<ContinuityPage />} />
                <Route path={WAITLIST_PATH} element={<WaitlistPage />} />
                <Route path={KIT_NL_PATH} element={<KitNlPage />} />
                <Route path="/tools/risk" element={<RiskCalculator />} />
                <Route path="/tools/supplies" element={<SuppliesPlanner />} />
                <Route path="/login" element={<Auth />} />
                <Route path="/auth/callback" element={<AuthCallback />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/premium/vault" element={gated(FLAGS.vault, <MasterKeyGate><Vault /></MasterKeyGate>)} />
                <Route path="/premium/plans" element={<MasterKeyGate><Plans /></MasterKeyGate>} />
                <Route path="/premium/plans/wizard" element={gated(FLAGS.aiExitRoutes, <MasterKeyGate><PlansWizard /></MasterKeyGate>)} />
                <Route path="/premium/red-folder" element={<MasterKeyGate><RedFolder /></MasterKeyGate>} />
                <Route path="/premium/backup" element={gated(FLAGS.cloudBackup, <MasterKeyGate><Backup /></MasterKeyGate>)} />
                <Route path="/premium/onboarding" element={<Onboarding />} />
                <Route path="/premium/risk" element={<RiskAssessment />} />
                <Route path="/toolkit" element={<Navigate to="/pricing" replace />} />
                <Route path="/panic" element={gated(FLAGS.panicButton, <Panic />)} />
                <Route path="/panic/setup" element={gated(FLAGS.panicButton, <PanicSetup />)} />
                <Route path="/panic/test" element={gated(FLAGS.panicButton, <PanicTest />)} />
                <Route path="/panic/history" element={gated(FLAGS.panicButton, <PanicHistory />)} />
                <Route path="/riskfunnel" element={<RiskFunnel />} />
                <Route path="/purchase-success" element={<PurchaseSuccess />} />
                <Route path="/claim" element={<Claim />} />
                <Route path="/privacy" element={<Privacy />} />
                <Route path="/terms" element={<Terms />} />
                <Route path="/admin" element={<AdminIndex />} />
                <Route path="/admin/users" element={<AdminUsers />} />
                <Route path="/admin/analytics" element={<AdminAnalytics />} />
                <Route path="/admin/features" element={<AdminFeatures />} />
                <Route path="/admin/emails" element={<AdminEmails />} />
                <Route path="/admin/prompts" element={<AdminPrompts />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              </Suspense>
              {/* DEV-only: Auth debug panel */}
              {import.meta.env.DEV && AuthDebugPanel && (
                <Suspense fallback={null}>
                  <AuthDebugPanel />
                </Suspense>
              )}
                </PageTracker>
              </BrowserRouter>
            </TooltipProvider>
          </VaultKeyProvider>
        </EntitlementsProvider>
      </AuthProvider>
    </LocaleProvider>
  </QueryClientProvider>
);

export default App;
