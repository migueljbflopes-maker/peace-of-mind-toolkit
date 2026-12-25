/**
 * The next national siren test: the first Monday of the month at 12:00,
 * never on a national or religious holiday (rijksoverheid.nl). Returns null
 * when that Monday is one we cannot be sure of, so the page never names a
 * wrong date.
 */
function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1));
}

const DAY = 864e5;
const sameDay = (a: Date, b: number) => a.getTime() === b;

/** "yes", "no" (a holiday, or 4 May, Remembrance Day) or "unsure" (5 May). */
function isTested(monday: Date): "yes" | "no" | "unsure" {
  const month = monday.getUTCMonth();
  const date = monday.getUTCDate();
  if (month === 4 && date === 5) return "unsure";
  const easter = easterSunday(monday.getUTCFullYear()).getTime();
  const holiday = (month === 0 && date === 1) || (month === 4 && date === 4) || sameDay(monday, easter + DAY) || sameDay(monday, easter + 50 * DAY);
  return holiday ? "no" : "yes";
}

export function nextSirenTest(now: Date): string | null {
  // The date in the Netherlands, whatever the visitor's own time zone; the hour decides on the day itself.
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, Number(p.value)]),
  );
  const today = Date.UTC(parts.year, parts.month - 1, parts.day);
  for (let i = 0; i < 4; i++) {
    const first = new Date(Date.UTC(parts.year, parts.month - 1 + i, 1));
    const monday = new Date(first.getTime() + ((8 - first.getUTCDay()) % 7) * DAY);
    if (monday.getTime() < today || (monday.getTime() === today && parts.hour >= 12)) continue;
    const tested = isTested(monday);
    if (tested === "unsure") return null;
    if (tested === "yes") return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(monday).replace(",", "");
  }
  return null;
}
