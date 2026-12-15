import { useState, forwardRef } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { FUNNEL_START_PATH, HOW_IT_WORKS_ANCHOR, PRICING_ANCHOR } from "@/config/routes";

/**
 * Conversion sprint nav (docs/BOARD_DECISIONS.md section 2): Logo, "How it
 * works", "Pricing" and one button, "Start my Red Folder". No features menu,
 * no sign-in, no premium upsell, no language switcher.
 */
export const NAV_LINKS = [
  { label: "How it works", href: `/#${HOW_IT_WORKS_ANCHOR}` },
  { label: "Pricing", href: `/#${PRICING_ANCHOR}` },
] as const;

export const NAV_CTA = { label: "Start my Red Folder", href: FUNNEL_START_PATH } as const;

const Navbar = forwardRef<HTMLElement>((_, ref) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav ref={ref} aria-label="Main" className="sticky top-0 z-50 bg-background/95 backdrop-blur-md border-b border-border/50">
      <div className="container-wide section-padding">
        <div className="flex items-center justify-between h-16">
          <Logo size="md" showText linkTo="/" />

          <div className="hidden md:flex items-center gap-2">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href}>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
                  {link.label}
                </Button>
              </a>
            ))}
            <Link to={NAV_CTA.href}>
              <Button variant="cta" size="sm">
                {NAV_CTA.label}
              </Button>
            </Link>
          </div>

          <button
            className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5 text-foreground" /> : <Menu className="h-5 w-5 text-foreground" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border bg-background animate-fade-in">
          <div className="section-padding py-4 space-y-2">
            {NAV_LINKS.map((link) => (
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
              <Button variant="cta" className="w-full">
                {NAV_CTA.label}
              </Button>
            </Link>
          </div>
        </div>
      )}
    </nav>
  );
});

Navbar.displayName = "Navbar";

export default Navbar;
