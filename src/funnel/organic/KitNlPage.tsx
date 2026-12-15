import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { MARKETS } from "../markets/registry";
import { START_PATH } from "../paths";
import { KIT_NL } from "../copy/en";

const h2 = "text-xl font-semibold text-ink md:text-2xl";

/**
 * /72-hour-kit-netherlands-english (BOARD_DECISIONS 3.7): the official
 * Dutch checklist in English, from the NL market data, with its sources.
 * One call to action; no affiliate links.
 */
export default function KitNlPage() {
  const nl = MARKETS.nl;
  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="mx-auto w-full max-w-[760px] flex-1 px-4 py-10 md:py-16">
        <p className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted md:text-[13px]">{KIT_NL.eyebrow}</p>
        <h1 className="mt-3 text-[30px] font-semibold leading-[1.15] tracking-[-0.015em] md:text-[44px]">{KIT_NL.h1}</h1>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-7 text-ink-muted">{KIT_NL.intro}</p>

        <section className="mt-10 border-t border-rule-strong pt-6">
          <h2 className={h2}>{KIT_NL.waterTitle}</h2>
          <p className="mt-2 text-base leading-7">{KIT_NL.waterText(nl.water.officialRule)}</p>
          <h2 className={`${h2} mt-8`}>{KIT_NL.foodTitle}</h2>
          <p className="mt-2 text-base leading-7">{KIT_NL.foodText}</p>
        </section>

        <section className="mt-10 border-t border-rule-strong pt-6">
          <h2 className={h2}>{KIT_NL.kitTitle}</h2>
          <ul className="mt-3">
            {nl.kitItems.map((k) => (
              <li key={k.id} className="border-b border-rule py-2.5 text-base leading-7">
                {k.item}
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10 border-t border-rule-strong pt-6">
          <h2 className={h2}>{KIT_NL.paperTitle}</h2>
          <p className="mt-2 max-w-[62ch] text-base leading-7">{KIT_NL.paperText}</p>
          <Link
            to={START_PATH}
            className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center rounded-[10px] bg-dossier px-7 text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink sm:w-auto"
          >
            {KIT_NL.cta}
          </Link>
          <p className="mt-3 text-sm text-ink-muted">{KIT_NL.ctaNote}</p>
        </section>

        <section className="mt-10 border-t border-rule pt-6">
          <h2 className="font-mono text-[12px] uppercase tracking-[0.08em] text-ink-muted">{KIT_NL.sourcesTitle}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {nl.sources.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center underline underline-offset-4">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </div>
  );
}
