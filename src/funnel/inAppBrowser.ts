/**
 * The browsers built into social apps often cannot save a download. When
 * /start or /success opens in one, the page says so and tells the visitor
 * to open it in their own browser (C11). Reads only the user agent, here.
 */
const APPS: [RegExp, string][] = [
  [/FBAN|FBAV|FB_IAB|FBIOS/, "Facebook"],
  [/Instagram/, "Instagram"],
  [/\bReddit\//i, "Reddit"],
  [/musical_ly|TikTok|BytedanceWebview/i, "TikTok"],
  [/LinkedInApp/, "LinkedIn"],
  [/Snapchat/, "Snapchat"],
  [/\bLine\//, "LINE"],
  [/Pinterest/, "Pinterest"],
];

/** The app's name when `ua` is an in-app browser, otherwise null. */
export function inAppBrowser(ua: string = typeof navigator === "undefined" ? "" : navigator.userAgent): string | null {
  for (const [pattern, name] of APPS) if (pattern.test(ua)) return name;
  return null;
}
