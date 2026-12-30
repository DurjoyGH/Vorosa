import { parseSourceDate } from "@/lib/dates";
import type { Reading } from "./reading";
import type { Finding } from "./types";

const MONTHS: [RegExp, number][] = [
  [/^জানু/, 1], [/^ফেব্রু/, 2], [/^মার্চ/, 3], [/^এপ্রিল/, 4], [/^মে/, 5], [/^জুন/, 6], [/^জুলাই/, 7], [/^আগ/, 8], [/^সেপ্টে/, 9], [/^অক্টো/, 10], [/^নভে/, 11], [/^ডিসে/, 12],
];
const DATE = /(?<!\d)(\d{1,2})(?:\s*[./-]+\s*(\d{1,2})\s*[./-]+\s*|\s*([\u0980-\u09ff]{2,12})\s*[,.]?\s*)(20\d{2})(?!\d)/g;
const TIME = /^([^\d]{0,40}?)(\d{1,2})\s*[.:]\s*(\d{2})(?!\d)/;
const MORNING = /সকাল/;
/** "বিকাল", "শবকাল", "িবকাল" and "ত্ত্ববকাল" are the same word in different damaged fonts. */
const LATER = /কাল|কেল|সন্ধ্যা|রাত|দুপুর/;
const MAX_GAP = 330;
const MAX_DAYS = 120;

interface Moment {
  at: number;
  value: string;
  time: number;
}

/** Every date in the text that is followed by a time of day. */
function moments(text: string): Moment[] {
  return [...text.matchAll(DATE)].flatMap((m) => {
    const month = m[2] ? Number(m[2]) : MONTHS.find(([name]) => name.test(m[3]!))?.[1];
    const clock = TIME.exec(text.slice(m.index + m[0].length, m.index + m[0].length + 60));
    if (!month || !clock) return [];
    const [, words, h, minute] = clock;
    let hour = Number(h);
    if (hour < 1 || hour > 12 || Number(minute) > 59) return [];
    const morning = MORNING.test(words!);
    if (!morning && !LATER.test(words!)) return [];
    // "12:00 at night" may mean either end of the day.
    if (hour === 12 && (morning || /রাত/.test(words!))) return [];
    if (!morning && hour < 12) hour += 12;
    const pad = (n: number | string) => String(n).padStart(2, "0");
    const day = `${m[4]}-${pad(month)}-${pad(m[1]!)}`;
    if (!parseSourceDate(day)) return [];
    const value = `${day}T${pad(hour)}:${minute}:00+06:00`;
    return [{ at: m.index, value, time: Date.parse(value) }];
  });
}

/** Finds the application period: the opening moment directly followed by the closing one. */
export function extractSchedule(reading: Reading): { opensAt: Finding<string> | null; closesAt: Finding<string> | null } {
  const all = moments(reading.text);
  const only = (values: Moment[]) => (new Set(values.map((v) => v.value)).size === 1 ? reading.find(values[0]!.value, values[0]!.at) : null);
  const pairs = all.flatMap((close, i) => {
    const open = all[i - 1];
    return open && close.at - open.at <= MAX_GAP && close.time > open.time && close.time - open.time <= MAX_DAYS * 86_400_000 ? [{ open, close }] : [];
  });
  if (pairs.length > 0) return { opensAt: only(pairs.map((p) => p.open)), closesAt: only(pairs.map((p) => p.close)) };
  // The opening date could not be read: the closing one still counts when it is named as such.
  const named = all.filter((m) => /শেষ তারিখ[^\d]{0,30}$/.test(reading.text.slice(Math.max(0, m.at - 60), m.at)));
  return { opensAt: null, closesAt: named.length > 0 ? only(named) : null };
}
