/** Bangladesh has used UTC+06:00 without daylight saving since 2010. */
const DHAKA_OFFSET = "+06:00";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 86_400_000;

/**
 * Parses a source date. A date without a time means the whole Dhaka day, so a
 * deadline uses `edge: "end"`. Anything unreliable becomes null, never a guess.
 */
export function parseSourceDate(value: unknown, edge: "start" | "end" = "end"): Date | null {
  if (typeof value !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, time, zone] = m;
  const calendar = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  if (calendar.getUTCMonth() !== Number(mo) - 1 || calendar.getUTCDate() !== Number(d)) return null;
  const year = Number(y);
  if (year < 2000 || year > 2100) return null;
  const clock = time ?? (edge === "end" ? "23:59:59.999" : "00:00:00.000");
  const date = new Date(`${y}-${mo}-${d}T${clock}${zone ?? DHAKA_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function isExpired(deadline: Date | null, now: Date): boolean {
  return deadline !== null && deadline.getTime() < now.getTime();
}

const dhakaDay = (date: Date) => Math.floor((date.getTime() + DHAKA_OFFSET_MS) / DAY_MS);

/** Calendar days until the deadline in Dhaka; 0 means today. */
export function daysLeft(deadline: Date, now: Date): number {
  return dhakaDay(deadline) - dhakaDay(now);
}

export type ApplicationState = "upcoming" | "open" | "closing_soon" | "closed";
export const CLOSING_SOON_DAYS = 3;

export function applicationState(publishedAt: Date | null, deadline: Date | null, now: Date): ApplicationState {
  if (isExpired(deadline, now)) return "closed";
  if (publishedAt && publishedAt > now) return "upcoming";
  if (deadline && daysLeft(deadline, now) <= CLOSING_SOON_DAYS) return "closing_soon";
  return "open";
}
