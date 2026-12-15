import Navbar from "@/components/Navbar";
import NewHero from "@/components/NewHero";
import ProductPillars from "@/components/ProductPillars";
import NewHowItWorks from "@/components/NewHowItWorks";
import OfflineReassurance from "@/components/OfflineReassurance";
import PriceBlock from "@/components/PriceBlock";
import FAQ from "@/components/FAQ";
import FinalCTA from "@/components/FinalCTA";
import Footer from "@/components/Footer";
import { useEffect } from "react";
import { FLAGS } from "@/config/flags";
import { track } from "@/analytics/track";

// Conversion sprint: one CTA (the hero's, repeated by the final CTA). The
// pillars section sells the vault and the panic button, so it only shows
// when one of them is switched back on. The Board's full section order
// (gallery in C8, copy pass in C13) follows.
const Index = () => {
  useEffect(() => track("landing_view"), []);
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <NewHero />
        {(FLAGS.vault || FLAGS.panicButton) && <ProductPillars />}
        <NewHowItWorks />
        <OfflineReassurance />
        <PriceBlock />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
