import { forwardRef } from "react";
import { Link } from "react-router-dom";
import { Logo } from "@/components/Logo";
import { FUNNEL_START_PATH } from "@/config/routes";
import { CONTINUITY_PATH } from "@/funnel/paths";
import { useMarket } from "@/funnel/markets";
import { guidesForMarket } from "@/funnel/copy/guides/meta";
import { LANDING } from "@/funnel/copy/en";

const Footer = forwardRef<HTMLElement>((_, ref) => {
  const currentYear = new Date().getFullYear();
  const guides = guidesForMarket(useMarket().id);

  return (
    <footer ref={ref} className="border-t border-border bg-background">
      <div className="container-wide section-padding py-12">
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand */}
          <div className="lg:col-span-2">
            <div className="mb-4">
              <Logo size="sm" showText linkTo="/" />
            </div>
            <p className="text-sm text-muted-foreground max-w-sm mb-4">
              Your household's emergency plan, on paper. Works offline.
            </p>
            <p className="text-xs text-muted-foreground/70">
              Disclaimer: Always follow guidance from your local civil protection authorities. 
              am-I-ready.com provides general information and should not replace official emergency instructions.
            </p>
          </div>

          {/* Tools */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Tools</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to={FUNNEL_START_PATH} className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  72-hour supply list
                </Link>
              </li>
            </ul>
          </div>

          {/* Guides (C14, S2.9): the market's pillar guides, not in the nav */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">{LANDING.footerGuides}</h4>
            <ul className="space-y-1" data-testid="footer-guides">
              {guides.map((g) => (
                <li key={g.path}>
                  <Link to={g.path} className="inline-flex min-h-[44px] items-center text-sm text-muted-foreground hover:text-foreground">
                    {g.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to={CONTINUITY_PATH} className="inline-flex min-h-[44px] items-center text-sm text-muted-foreground hover:text-foreground">
                  {LANDING.footerContinuity}
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-semibold text-foreground mb-4">Legal</h4>
            <ul className="space-y-2.5">
              <li>
                <Link to="/privacy" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link to="/withdraw" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Withdraw from contract here
                </Link>
              </li>
              <li>
                <a href="mailto:welcome@am-i-ready.com" className="text-sm text-muted-foreground hover:text-primary transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-border">
          <p className="text-sm text-muted-foreground text-center">
            © {currentYear} am-I-ready.com. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = "Footer";

export default Footer;