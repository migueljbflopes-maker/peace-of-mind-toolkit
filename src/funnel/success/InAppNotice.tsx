import { useState } from "react";
import { inAppBrowser } from "../inAppBrowser";
import { IN_APP } from "../copy/en";

/** Shown on /start and /success inside a social app's browser (C11). */
export function InAppNotice() {
  const [app] = useState(() => inAppBrowser());
  if (!app) return null;
  return (
    <p role="note" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      {IN_APP.warning(app)}
    </p>
  );
}
