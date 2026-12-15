import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";
import { FUNNEL_START_PATH } from "@/config/routes";
import { useMarket } from "@/funnel/markets";
import { RedFolderMockup } from "@/components/RedFolderMockup";

/**
 * Landing hero, copy from docs/REUNIAO_01_BOARD.md section 2. One CTA only.
 * The visual is the Red Folder itself (C8): the fictional Jansen family's
 * PDF, visible above the fold on phones and desktops.
 */
export const HERO_CTA_LABEL = "Start my Red Folder — free to fill";

const NewHero = () => {
  const market = useMarket();
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#fbf6f4] to-background">
      <div className="container-wide section-padding grid md:grid-cols-[1.1fr_0.9fr] gap-6 md:gap-12 items-center py-6 md:py-16">
        <div className="text-center md:text-left">
          <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#a8201a]/10 text-[#8a1b16] text-xs sm:text-sm font-medium mb-4 md:mb-6">
            The 72-hour kit covers water and food. This covers everything else.
          </p>

          <h1 className="text-[1.75rem] leading-tight sm:text-4xl md:text-5xl font-bold text-foreground mb-4 tracking-tight">
            Your household's emergency plan, on paper, in 10 minutes.
          </h1>

          <RedFolderMockup className="w-[52%] max-w-[230px] my-5 md:hidden" />

          <p className="text-base sm:text-lg text-muted-foreground mb-6 md:mb-8 max-w-xl mx-auto md:mx-0">
            Answer a few questions about your household. Get a printable Red Folder: contacts, medication, documents,
            meeting points and a 72-hour supply list sized for your family. Works offline. Nothing leaves your device.
          </p>

          <div className="flex flex-col items-center md:items-start gap-3 mb-6">
            <Link to={FUNNEL_START_PATH}>
              <Button variant="cta" size="lg" className="w-full sm:w-auto text-base md:text-lg px-8 py-6 shadow-lg">
                {HERO_CTA_LABEL}
              </Button>
            </Link>
            <p className="text-sm text-muted-foreground">You only pay ({market.price.label}, once) when you download the final PDF.</p>
          </div>

          <div className="flex flex-wrap justify-center md:justify-start gap-4 md:gap-6">
            {["Works offline", "No account", "No subscription"].map((label) => (
              <span key={label} className="text-foreground/80 text-xs md:text-sm font-medium flex items-center gap-1.5">
                <CheckCircle className="h-4 w-4 text-primary" />
                {label}
              </span>
            ))}
          </div>
        </div>

        <div className="hidden md:block pr-[10%]">
          <RedFolderMockup className="w-full max-w-[380px]" />
          <p className="text-xs text-muted-foreground mt-12 text-center">Example with a fictional family. Yours holds your own answers.</p>
        </div>
      </div>
    </section>
  );
};

export default NewHero;
