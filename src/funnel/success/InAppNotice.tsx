import { useState } from "react";
import { inAppBrowser } from "../inAppBrowser";
import { IN_APP } from "../copy/en";

/** Shown on /start and /success inside a social app's browser (C11). */
export function InAppNotice() {
  const [app] = useState(() => inAppBrowser());
  if (!app) return null;
  return (
    <p role="note" className="mb-4 rounded-[4px] border border-rule-strong bg-paper-raised px-3 py-2 text-sm text-ink">
      {IN_APP.warning(app)}
    </p>
  );
}
