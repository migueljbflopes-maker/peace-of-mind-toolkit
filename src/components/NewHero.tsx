import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CheckCircle } from "lucide-react";
import heroSplitBg from "@/assets/hero-split-bg.jpg";
import { FUNNEL_START_PATH } from "@/config/routes";
import { PRICE_LABEL } from "@/config/pricing";

/**
 * Landing hero, copy from docs/REUNIAO_01_BOARD.md section 2. One CTA only.
 * The background photo is replaced by the 6-page PDF mockup in C8.
 */
export const HERO_CTA_LABEL = "Start my Red Folder — free to fill";

const NewHero = () => {
  return (
    <section
      className="relative min-h-[85vh] md:min-h-[80vh] flex items-center justify-center bg-cover bg-center"
      style={{ backgroundImage: `url(${heroSplitBg})` }}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/50 to-black/70" />

      <div className="relative z-10 text-center px-4 max-w-4xl mx-auto py-8">
        <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-sm text-white/90 text-sm font-medium mb-6">
          The 72-hour kit covers water and food. This covers everything else.
        </p>

        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4 drop-shadow-lg tracking-tight leading-tight">
          Your household's emergency plan, on paper, in 10 minutes.
        </h1>

        <p className="text-lg sm:text-xl text-white/85 mb-8 drop-shadow-md max-w-2xl mx-auto">
          Answer a few questions about your household. Get a printable Red Folder: contacts, medication, documents,
          meeting points and a 72-hour supply list sized for your family. Works offline. Nothing leaves your device.
        </p>

        <div className="flex flex-col items-center gap-3 mb-8">
          <Link to={FUNNEL_START_PATH}>
            <Button
              variant="cta"
              size="lg"
              className="w-full sm:w-auto text-base md:text-lg px-8 py-6 shadow-xl hover:shadow-2xl transition-all"
            >
              {HERO_CTA_LABEL}
            </Button>
          </Link>
          <p className="text-sm text-white/80">You only pay ({PRICE_LABEL}, once) when you download the final PDF.</p>
        </div>

        <div className="flex flex-wrap justify-center gap-4 md:gap-6">
          {["Works offline", "No account", "No subscription"].map((label) => (
            <span key={label} className="text-white/90 text-xs md:text-sm font-medium flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 text-primary" />
              {label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

export default NewHero;
