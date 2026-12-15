import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useMarket } from "@/funnel/markets";
import { FUNNEL_START_PATH, PRICING_ANCHOR } from "@/config/routes";
import { RED_FOLDER_BONUS, RED_FOLDER_PAGES, RED_FOLDER_TERMS } from "@/config/redFolder";

/** Landing price block (docs/REUNIAO_01_BOARD.md section 2, "PREÇO"). */
const PriceBlock = () => {
  const market = useMarket();
  return (
    <section id={PRICING_ANCHOR} className="py-16 bg-section scroll-mt-16">
      <div className="container mx-auto px-4">
        <div className="max-w-xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
            {market.price.label}, once. No subscription, no account.
          </h2>
          <p className="text-muted-foreground mb-6">
            Fill it in for free. Pay only when you download the clean PDF.
            14-day refund, no questions.
          </p>
          <ol className="grid sm:grid-cols-2 gap-2 text-left mb-3">
            {RED_FOLDER_PAGES.map((page, index) => (
              <li
                key={page}
                className="flex items-center gap-3 p-3 bg-card border border-border rounded-xl text-sm font-medium"
              >
                <span className="w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center shrink-0">
                  {index + 1}
                </span>
                {page}
              </li>
            ))}
          </ol>
          <p className="text-sm text-foreground mb-6" data-testid="value-stack">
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
            <Button size="lg" variant="cta">
              Start my Red Folder
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
};

export default PriceBlock;
