import { Link } from "react-router-dom";
import { FileText, Lock, Map, Download, ArrowRight, Check, CheckCircle2, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useAuth } from "@/hooks/useAuth";
import { FLAGS } from "@/config/flags";
import { FUNNEL_START_PATH } from "@/config/routes";
import { PRICE_LABEL } from "@/config/pricing";
import { RED_FOLDER_BONUS, RED_FOLDER_PAGES, RED_FOLDER_TERMS, RED_FOLDER_VALUE_STACK } from "@/config/redFolder";

const Pricing = () => {
  const { isAuthenticated } = useAuth();
  const { isPremium } = useEntitlements();

  // Accounts bought before the sprint still find their tools, minus the ones
  // switched off in src/config/flags.ts.
  if (isAuthenticated && isPremium) {
    const premiumFeatures = [
      { icon: Lock, label: "Encrypted Vault", href: "/premium/vault", on: FLAGS.vault },
      { icon: Map, label: "Plans A & B", href: "/premium/plans", on: true },
      { icon: FileText, label: "Red Folder PDF", href: "/premium/red-folder", on: true },
      { icon: Download, label: "Backup & Restore", href: "/premium/backup", on: FLAGS.cloudBackup },
      { icon: Bell, label: "Panic Button", href: "/panic/setup", on: FLAGS.panicButton },
    ].filter((feature) => feature.on);

    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <main className="pt-20">
          <section className="py-12">
            <div className="container mx-auto px-4">
              <div className="max-w-md mx-auto text-center">
                <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="h-7 w-7 text-primary" />
                </div>
                <h1 className="text-xl font-bold text-foreground mb-2">You're already Premium</h1>
                <p className="text-sm text-muted-foreground mb-6">Access your tools below.</p>
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {premiumFeatures.map((feature) => (
                    <Link
                      key={feature.href}
                      to={feature.href}
                      className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl hover:border-primary/50 transition-colors"
                    >
                      <feature.icon className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium text-foreground">{feature.label}</span>
                    </Link>
                  ))}
                </div>
                <Link to="/dashboard">
                  <Button className="gap-2">
                    Go to Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </section>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-16">
        <section className="py-10">
          <div className="container mx-auto px-4">
            <div className="max-w-xl mx-auto text-center">
              <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">The Red Folder</h1>
              <p className="text-muted-foreground mb-6">
                Your household's emergency plan: {RED_FOLDER_VALUE_STACK}. Fill it in for free. Pay only when you
                download the clean PDF.
              </p>
              <div className="flex items-baseline justify-center gap-2 mb-6">
                <span className="text-3xl font-bold text-foreground">{PRICE_LABEL}</span>
                <span className="text-sm text-muted-foreground">once</span>
              </div>

              <ol className="text-left space-y-2 mb-3">
                {RED_FOLDER_PAGES.map((page, index) => (
                  <li key={page} className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl">
                    <span className="w-7 h-7 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    <span className="text-sm font-medium text-foreground">{page}</span>
                  </li>
                ))}
              </ol>
              <p className="text-sm text-foreground mb-6 text-left">
                <span className="font-semibold">+ 2 bonus printable sheets:</span> {RED_FOLDER_BONUS}
              </p>

              <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 mb-8 text-sm text-muted-foreground">
                {RED_FOLDER_TERMS.map((term) => (
                  <li key={term} className="flex items-center gap-1">
                    <Check className="h-4 w-4 text-primary" />
                    {term}
                  </li>
                ))}
              </ul>

              <Link to={FUNNEL_START_PATH}>
                <Button size="lg" variant="cta" className="gap-2">
                  Start my Red Folder
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Pricing;
