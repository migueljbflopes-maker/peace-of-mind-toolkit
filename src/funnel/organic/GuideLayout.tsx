import { Fragment, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { mockupFor } from "@/components/RedFolderMockup";
import { track } from "@/analytics/track";
import { cn } from "@/lib/utils";
import { MARKETS } from "../markets/registry";
import { useMarket } from "../markets";
import type { MarketId } from "../markets/types";
import { START_PATH } from "../paths";
import { GUIDE_UI } from "../copy/en";
import { guideByPath, PRINTABLES, type Block, type Guide } from "../copy/guides";
import { SectionIndex, mono, wrap } from "../landing/editorial";

/**
 * A pillar guide (SEO_MASTERPLAN S2.1), in the landing's "civic utility"
 * grammar (docs/DESIGN_SYSTEM.md): mono index on a 1px rule, 12 columns,
 * title in 4 and text in 8, paper and ink, one red element: the call to
 * action at the end. No answers are asked for here and nothing is sent.
 */

/** `/start` with the market and the guide as the campaign (S2.11). */
export function guideCtaHref(guide: Guide, market: MarketId): string {
  const q = new URLSearchParams({ m: market, utm_source: "am-i-ready", utm_medium: "guide", utm_campaign: guide.slug });
  return `${START_PATH}?${q.toString()}`;
}

export function sectionId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const linkClass = "underline decoration-1 underline-offset-[3px] hover:text-ink";

/** Text with `[words](href)` links: internal ones through the router, external in a new tab. */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, words, href] = m;
    out.push(
      href.startsWith("/") ? (
        <Link key={m.index} to={href} className={linkClass}>
          {words}
        </Link>
      ) : (
        <a key={m.index} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {words}
        </a>
      ),
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

const body = "max-w-[68ch] text-[17px] leading-[1.7] text-ink";
const caption = cn(mono, "mb-3");

function BlockView({ block, market }: { block: Block; market: MarketId }) {
  switch (block.kind) {
    case "p":
      return (
        <p className={body}>
          <Rich text={block.text} />
        </p>
      );
    case "ul":
    case "ol": {
      const List = block.kind === "ul" ? "ul" : "ol";
      return (
        <List className={cn("max-w-[68ch] border-t border-rule", block.kind === "ol" && "[counter-reset:item]")}>
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-4 border-b border-rule py-3 text-[17px] leading-[1.6]">
              <span aria-hidden className="w-6 shrink-0 pt-[3px] font-mono text-[13px] tabular-nums text-ink-muted">
                {block.kind === "ol" ? String(i + 1).padStart(2, "0") : "—"}
              </span>
              <span>
                <Rich text={item} />
              </span>
            </li>
          ))}
        </List>
      );
    }
    case "checklist":
      return (
        <div className="max-w-[68ch]">
          <p className={caption}>{block.caption}</p>
          <ul className="border-t border-rule-strong">
            {block.items.map((item, i) => (
              <li key={i} className="flex items-start gap-4 border-b border-rule py-3 text-[17px] leading-[1.6]">
                <span aria-hidden className="mt-[5px] h-[18px] w-[18px] shrink-0 rounded-[2px] border border-ink/60" />
                <span>
                  <Rich text={item} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "table":
      return (
        <div className="max-w-full overflow-x-auto">
          <table className={cn("w-full border-collapse text-left text-[15px] leading-[1.5] tabular-nums md:text-base", block.head.length > 3 && "min-w-[480px]")}>
            <caption className={cn(caption, "text-left")}>{block.caption}</caption>
            <thead>
              <tr className="border-y border-rule-strong">
                {block.head.map((h, i) => (
                  <th key={i} scope="col" className="py-2.5 pr-4 align-bottom font-mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r} className="border-b border-rule">
                  {row.map((cell, c) => (
                    <td key={c} className={cn("py-3 pr-4 align-top", c === 0 && "font-medium")}>
                      <Rich text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "example": {
      const set = mockupFor(MARKETS[market]);
      return (
        <figure>
          <p className={caption}>{GUIDE_UI.exampleLabel(set.family)}</p>
          <div className={cn("grid gap-4", block.pages.length > 1 ? "grid-cols-2 md:grid-cols-3" : "max-w-[360px]")}>
            {block.pages.map((n) => (
              <img
                key={n}
                src={set.pages[n - 1]}
                alt={GUIDE_UI.examplePageAlt(set.family, n)}
                width={set.width}
                height={set.height}
                loading="lazy"
                decoding="async"
                className="h-auto w-full rounded-[2px] bg-white ring-1 ring-rule"
              />
            ))}
          </div>
          <figcaption className="mt-3 max-w-[68ch] text-sm leading-6 text-ink-muted">{block.caption}</figcaption>
        </figure>
      );
    }
    case "printable": {
      const p = PRINTABLES[block.printable];
      const btn =
        "inline-flex min-h-[48px] items-center justify-center rounded-[4px] border border-ink px-5 text-[15px] font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper";
      return (
        <div className="max-w-[68ch] rounded-[4px] border border-rule-strong bg-paper-raised p-5 md:p-6" data-testid={`printable-${block.printable}`}>
          <p className="text-lg font-semibold">{p.title}</p>
          <p className="mt-2 text-base leading-7 text-ink-muted">
            <Rich text={block.text} />
          </p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <a href={p.a4} download className={btn}>
              {GUIDE_UI.printableA4}
            </a>
            <a href={p.letter} download className={btn}>
              {GUIDE_UI.printableLetter}
            </a>
          </div>
        </div>
      );
    }
    case "note":
      return (
        <p className="max-w-[68ch] border-l-2 border-ink pl-4 text-base leading-7 text-ink">
          <Rich text={block.text} />
        </p>
      );
  }
}

function GuideSectionView({ n, id, title, children }: { n: number; id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 py-10 md:py-16">
      <div className={cn(wrap, "grid gap-y-6 md:grid-cols-12 md:gap-x-8")}>
        <div className="md:col-span-4">
          <SectionIndex n={n} label={title} />
          <h2 className="mt-5 text-[24px] font-semibold leading-[1.15] tracking-[-0.015em] md:text-[30px]">{title}</h2>
        </div>
        <div className="min-w-0 space-y-6 md:col-span-8 md:pt-[52px]">{children}</div>
      </div>
    </section>
  );
}

export function GuideLayout({ guide }: { guide: Guide }) {
  const visitor = useMarket();
  const market: MarketId = guide.market ?? visitor.id;
  const home = MARKETS[market].landingPath;
  const ctaHref = guideCtaHref(guide, market);
  const faqN = guide.sections.length + 1;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-paper text-ink">
      <Navbar />
      <main className="flex-1">
        <header className="pb-6 pt-8 md:pb-10 md:pt-14">
          <div className={wrap}>
            <nav aria-label={GUIDE_UI.breadcrumb} className={mono}>
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link to={home} className="inline-flex min-h-[44px] items-center underline-offset-4 hover:underline">
                    {GUIDE_UI.home}
                  </Link>
                </li>
                <li aria-hidden>/</li>
                <li aria-current="page">{guide.label}</li>
              </ol>
            </nav>
            <div className="grid gap-y-6 md:grid-cols-12 md:gap-x-8">
              <div className="md:col-span-9">
                <p className={cn(mono, "mt-4")}>{guide.eyebrow}</p>
                <h1 className="mt-4 max-w-[22ch] text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] md:text-[52px]">{guide.h1}</h1>
                {guide.intro.map((t, i) => (
                  <p key={i} className={cn("mt-5 max-w-[65ch] text-[18px] leading-[1.65]", i === 0 ? "text-ink" : "text-ink-muted")}>
                    <Rich text={t} />
                  </p>
                ))}
              </div>
            </div>
            <nav aria-label={GUIDE_UI.contents} className="mt-10 border-t border-rule-strong pt-3 md:mt-14">
              <p className={mono}>{GUIDE_UI.contents}</p>
              <ol className="mt-3 grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
                {guide.sections.map((s, i) => (
                  <li key={s.title}>
                    <a href={`#${sectionId(s.title)}`} className="flex min-h-[44px] items-center gap-3 border-b border-rule text-[15px] hover:text-ink-muted">
                      <span className="font-mono text-[12px] tabular-nums text-ink-muted">{String(i + 1).padStart(2, "0")}</span>
                      {s.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </div>
        </header>

        {guide.sections.map((s, i) => (
          <GuideSectionView key={s.title} n={i + 1} id={sectionId(s.title)} title={s.title}>
            {s.blocks.map((b, j) => (
              <Fragment key={j}>
                <BlockView block={b} market={market} />
              </Fragment>
            ))}
          </GuideSectionView>
        ))}

        <GuideSectionView n={faqN} id="faq" title={GUIDE_UI.faqTitle}>
          <div className="max-w-[68ch] border-t border-rule-strong">
            {guide.faq.map((item) => (
              <details key={item.q} className="group border-b border-rule">
                <summary className="flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-6 py-4 text-[17px] font-medium leading-6 text-ink">
                  {item.q}
                  <span aria-hidden className="font-mono text-lg text-ink-muted transition-transform duration-150 group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="pb-5 text-base leading-7 text-ink-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </GuideSectionView>

        <section className="border-t border-rule py-14 md:py-20" data-testid="guide-cta">
          <div className={cn(wrap, "grid gap-y-6 md:grid-cols-12 md:items-end md:gap-x-8")}>
            <div className="md:col-span-8">
              <h2 className="max-w-[22ch] text-[28px] font-semibold leading-[1.1] tracking-[-0.02em] md:text-[40px]">{guide.cta.title}</h2>
              <p className="mt-4 max-w-[60ch] text-[17px] leading-7 text-ink-muted">{guide.cta.text}</p>
            </div>
            <div className="md:col-span-4 md:justify-self-end">
              <Link
                to={ctaHref}
                onClick={() => track("guide_cta_click", { slug: guide.slug })}
                className="inline-flex min-h-[52px] w-full items-center justify-center rounded-[4px] bg-dossier px-7 text-center text-base font-semibold text-white transition-colors duration-150 hover:bg-dossier-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:min-h-[56px] md:w-auto md:text-[17px]"
              >
                {guide.cta.label}
              </Link>
              <p className="mt-3 text-sm text-ink-muted">{GUIDE_UI.ctaNote}</p>
            </div>
          </div>
        </section>

        <section className="pb-14 md:pb-20">
          <div className={wrap}>
            <p className={cn(mono, "border-t border-rule pt-3")}>{GUIDE_UI.sourcesTitle}</p>
            <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
              {guide.sources.map((s) => (
                <li key={s.href}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center text-sm underline underline-offset-4">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

/** The route element for every guide path: looks the guide up by the URL. */
export default function GuidePage() {
  const { pathname } = useLocation();
  const guide = guideByPath(pathname.replace(/\/$/, "") || "/");
  if (!guide) return null;
  return <GuideLayout guide={guide} />;
}
