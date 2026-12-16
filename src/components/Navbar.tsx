import { useState, forwardRef } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { FUNNEL_START_PATH, HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";
import { useMarket } from "@/funnel/markets";
import { SEAL } from "@/funnel/copy/en";

/**
 * Conversion sprint nav (docs/BOARD_DECISIONS.md section 2): Logo, "How it
 * works", "What's included" and one button, "Start my Red Folder". No features menu,
 * no sign-in, no premium upsell, no language switcher.
 */
export const NAV_LINKS = [
  { label: "How it works", href: `/#${HOW_IT_WORKS_ANCHOR}` },
  { label: "What's included", href: `/#${PRICING_ANCHOR}` },
] as const;

export const NAV_CTA = { label: "Start my Red Folder", href: FUNNEL_START_PATH } as const;

const Navbar = forwardRef<HTMLElement>((_, ref) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // The anchors point at this market's own landing page (/, /uk or /us).
  const market = useMarket();
  const landing = market.landingPath;
  const links = NAV_LINKS.map((link) => ({ ...link, href: landing === "/" ? link.href : link.href.replace(/^\//, landing) }));

  return (
    <>
    {/* C15f: a quiet seal that says what this is, without posing as a government site. */}
    <p className="border-b border-rule bg-paper-sunk">
      <span className="container-wide section-padding flex min-h-7 items-center py-1 font-mono text-[10.5px] uppercase leading-4 tracking-[0.1em] text-ink-muted md:text-[11px]">
        {SEAL(market)}
      </span>
    </p>
    <nav ref={ref} aria-label="Main" className="sticky top-0 z-50 bg-paper border-b border-rule">
      <div className="container-wide section-padding">
        <div className="flex items-center justify-between h-14 md:h-16">
          <Logo size="md" showText linkTo="/" />

          <div className="hidden md:flex items-center gap-2">
            {links.map((link) => (
              <a key={link.href} href={link.href}>
                <Button variant="ghost" size="sm" className="text-[14px] text-ink-muted hover:bg-transparent hover:text-ink">
                  {link.label}
                </Button>
              </a>
            ))}
            <Link to={NAV_CTA.href}>
              <Button variant="outline" size="sm" className="ml-2 h-10 rounded-[4px] border-ink bg-transparent px-4 text-ink hover:bg-ink hover:text-paper">
                {NAV_CTA.label}
              </Button>
            </Link>
          </div>

          <button
            className="md:hidden -mr-2 flex h-11 w-11 items-center justify-center rounded-lg hover:bg-accent transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5 text-foreground" /> : <Menu className="h-5 w-5 text-foreground" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-background">
          <div className="section-padding py-4 space-y-2">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2.5 rounded-lg font-medium hover:bg-accent transition-colors"
              >
                {link.label}
              </a>
            ))}
            <Link to={NAV_CTA.href} onClick={() => setMobileMenuOpen(false)} className="block pt-2">
              <Button variant="outline" className="h-11 w-full border-ink/70 bg-transparent text-ink">
                {NAV_CTA.label}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </nav>
    </>
  );
});

Navbar.displayName = "Navbar";

export default Navbar;
