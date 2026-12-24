import LandingPage from "@/funnel/landing/LandingPage";
import { OfferLandingRoute } from "@/funnel/landing/offerRoute";
import { useMarket } from "@/funnel/markets";

// The landing page of /, /uk and /us (C13). The market comes from the path.
// The Netherlands gets the pay-first page (Board #3, 2026-12-24); the UK and
// the US keep the build-first one until that page has sold something.
const Index = () => (useMarket().id === "nl" ? <OfferLandingRoute /> : <LandingPage />);

export default Index;
