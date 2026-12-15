import { useState } from "react";
import { Button } from "@/components/ui/button";
import { adsConsent, adsConversionId, setAdsConsent } from "./googleAds";

/**
 * The one consent question (C12): a Google Ads cookie that tells us which ad
 * brought a buyer. Shown only when a conversion id is configured and the
 * visitor has not answered. Plausible needs no consent: it sets no cookie.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(() => !!adsConversionId() && adsConsent() === null);
  if (!open) return null;
  const choose = (choice: "granted" | "denied") => {
    setAdsConsent(choice);
    setOpen(false);
  };
  return (
    <div role="dialog" aria-label="Cookie choice" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background p-4 shadow-lg print:hidden">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm text-foreground">
          May we use one Google Ads cookie to see which ads bring buyers? It never sees your answers or your PDF.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => choose("denied")}>
            No, thanks
          </Button>
          <Button size="sm" onClick={() => choose("granted")}>
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
