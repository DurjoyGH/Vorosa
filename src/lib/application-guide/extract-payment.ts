import type { Reading } from "./reading";
import type { FeeTier, Finding, SmsPayment } from "./types";

/*
 * Fees are read from digits and a few anchor words, because the Bengali letters of many PDFs are
 * scrambled ("মোট" may arrive as "রমাট", "বমাট" or "মাট"). Every rule prefers finding nothing to
 * finding something wrong.
 */
const TOTAL = /(?:মোট|[রবম]?মাট|োট)\s*[:=]?\s*(?:\((\d+(?:\s*\+\s*\d+)+)\)\s*[-=]*\s*)?(\d{2,4})(?=\s*(?:\/|-|\(|টাকা|টাা))/g;
const AMOUNT = /(?<![\d.+])0?(\d{1,4})(?=\s*(?:\/|-?\s*\(|-?\s*টাকা|-\s))/g;
/** "02 (দুই) টি SMS", "72 (বাহাত্তর) ঘণ্টা" and "10%" are numbers but not amounts. */
const NOT_AMOUNTS = /\d+\s*\([^)\d]{1,8}\)\s*টি|\d+\s*(?:\([^)]{0,14}\)\s*)?(?:টি|a)?\s*(?:SMS|sms)|\d+\s*(?:\([^)]{0,14}\)\s*)?ঘ|\d+\s*%/g;
/** Groups that pay a reduced fee, by the words that survive damaged fonts. */
const REDUCED = /নৃ|শারী|প্রতিবন্ধ|অনগ্রসর|অিগ্রসর|অনিসর|অনUসর|ক্ষুদ্র|নাগরিক/;
const GRADE = /গ্রেড|গ্রড|ড্রেড/;
const RANGE = /^\s*(?:ম|তম|শ|নং|নম্বর|নাং)?\s*(?:-|হতে|হইতে|থেকে|মথনক|রর্থদক|র্থদক|বেদক|হদত|হেত|থেক|to)\s*(?:ক্রমিক)?\s*$/;
const LIST = /^\s*(?:ম|তম|শ|নং|নম্বর|নাং)?\s*(?:,|ও|এবং|এবাং)\s*$/;
const MAX_SEGMENT = 420;

/** Reads "1-3, 5 ও 7 হতে 9" as ranges. Null when the words between two numbers are not understood. */
function parseRanges(text: string): [number, number][] | null {
  const numbers = [...text.matchAll(/(?<![\d.])0?(\d{1,2})(?![\d.]*\d)/g)];
  const ranges: [number, number][] = [];
  let open = false;
  for (const [i, m] of numbers.entries()) {
    const value = Number(m[1]);
    const between = i === 0 ? "," : text.slice(numbers[i - 1]!.index + numbers[i - 1]![0].length, m.index);
    if (RANGE.test(between) && open) {
      if (value <= ranges.at(-1)![1]) return null;
      ranges.at(-1)![1] = value;
      open = false;
    } else if (i === 0 || LIST.test(between)) {
      ranges.push([value, value]);
      open = true;
    } else return null;
  }
  return ranges;
}

function scopeOf(text: string): Pick<FeeTier, "scope" | "ranges"> | null {
  const ranges = parseRanges(text);
  if (!ranges) return null;
  if (ranges.length === 0) return { scope: "all", ranges };
  return { scope: GRADE.test(text) ? "grade" : "serial", ranges };
}

const sameTier = (a: FeeTier, b: FeeTier) => a.group === b.group && a.scope === b.scope && JSON.stringify(a.ranges) === JSON.stringify(b.ranges);

/** Amounts of one fee sentence. Null when they do not account for the total exactly. */
function splitTotal(amounts: number[], total: number, sum: string | undefined): Pick<FeeTier, "fee" | "charge"> | null {
  if (amounts.length === 0) return { fee: null, charge: null };
  const fee = amounts[0]!;
  if (sum) {
    const parts = sum.split("+").map(Number);
    return parts[0] === fee && parts.reduce((a, b) => a + b, 0) === total ? { fee, charge: total - fee } : null;
  }
  return amounts.length === 2 && fee + amounts[1]! === total ? { fee, charge: amounts[1]! } : null;
}

/** Finds each stated fee and the posts it applies to. `unclearPage` is set when a fee sentence could not be used. */
export function extractFees(reading: Reading): { fees: Finding<FeeTier>[]; unclearPage: number | null } {
  const { text } = reading;
  const fees: Finding<FeeTier>[] = [];
  const conflicting: FeeTier[] = [];
  let unclearPage: number | null = null;
  let previousEnd = 0;
  for (const match of text.matchAll(TOTAL)) {
    const end = match.index + match[0].length;
    let from = Math.max(previousEnd, match.index - MAX_SEGMENT);
    const continues = from === previousEnd && previousEnd > 0;
    let segment = text.slice(from, match.index);
    // The first sentence starts after "through any prepaid mobile number", whose own numbers do not count.
    const start = continues ? null : [...segment.matchAll(/(?:mobile|মোবাইল|SMS)[^\d]{0,40}/gi)].filter((m) => !/\d{2,4}\s*(?:\/|\()/.test(segment.slice(0, m.index).replace(NOT_AMOUNTS, "")))[0];
    if (start) {
      from += start.index;
      segment = segment.slice(start.index);
    }
    // Keeps every position, so that amounts can be located in the original text.
    const clean = segment.replace(NOT_AMOUNTS, (s) => " ".repeat(s.length));
    const amounts = [...clean.matchAll(AMOUNT)].filter((m) => Number(m[1]) > 0);
    const money = /টাকা|টাা|\/-|ফি|চার্জ/.test(segment.slice(-160)) || /^\s*(?:\/-|\(?[^)]{0,30}\)?\s*টাকা)/.test(text.slice(end, end + 40));
    if (!money || !(continues || amounts.length > 0 || /(?:বাবদ|বাবে|বাব)/.test(segment))) continue;

    previousEnd = end;
    const total = Number(match[2]);
    const head = clean.slice(0, amounts[0]?.index).replace(/^[^,;।]*?টাকা[\s,;।]*/, "");
    const split = splitTotal(amounts.map((m) => Number(m[1])), total, match[1]);
    const reducedAt = head.search(REDUCED);
    // "Serial 15 to 17 and disadvantaged candidates of all grades": only the part before "and" names posts by number.
    const [, own, joined] = /^(.*\d[^\d]*?)(\s(?:এবং|এবাং|ও)\s.*)?$/s.exec(reducedAt === -1 ? head : head.slice(0, reducedAt)) ?? [, "", undefined];
    const general = scopeOf(reducedAt === -1 ? head : own!);
    const tiers: Pick<FeeTier, "group" | "scope" | "ranges">[] = [];
    if (reducedAt === -1) {
      if (general) tiers.push({ group: "general", ...general });
    } else {
      // "Grades 17 to 20 and candidates from small ethnic groups: 56 taka" states two fees at once.
      if (general && general.ranges.length > 0 && joined) tiers.push({ group: "general", ...general });
      if (general) tiers.push({ group: "reduced", scope: "all", ranges: [] });
    }
    if (!split || tiers.length === 0 || total < 20) {
      unclearPage ??= reading.find(null, match.index).page;
      continue;
    }
    for (const tier of tiers) {
      const value: FeeTier = { ...tier, ...split, total };
      const known = fees.find((f) => sameTier(f.value, value));
      if (!known) fees.push(reading.find(value, from + (amounts[0]?.index ?? segment.length), match.index));
      else if (known.value.total !== total) conflicting.push(value);
    }
  }
  if (conflicting.length > 0) unclearPage ??= fees.find((f) => conflicting.some((c) => sameTier(f.value, c)))!.page;
  return { fees: fees.filter((f) => !conflicting.some((c) => sameTier(f.value, c))), unclearPage };
}

const SPACE = "[\\s<>\\[\\](){}_-]*(?:(?:space|spaces|স্পেস)[\\s<>\\[\\](){}_-]*(?:দিয়ে\\s*)?)?";
const CODE = "(?<![A-Za-z<])([A-Z][A-Z0-9]{1,24})";
export const FIRST_SMS = new RegExp(`${CODE}${SPACE}(?:user|User|USER)\\s*[_-]?\\s*(?:ID|Id|id|1D|lD)`.replaceAll("space", "[Ss]pace"), "g");
export const SECOND_SMS = new RegExp(`${CODE}${SPACE}(?:Yes|YES|yes)${SPACE}PIN`.replaceAll("space", "[Ss]pace"), "g");
const RESERVED = new Set(["SMS", "USER", "HELP", "PIN", "YES", "ID", "TYPE", "SEND", "ONLINE", "QR", "PDF", "SPACE"]);
const SENT_TO = /(?<!\d)(\d{4,6})(?!\d)/g;

/** The number a message is sent to: the one named with "send" right after the message. */
function destinations(text: string, at: number): string[] {
  const near = text.slice(at, at + 90);
  return /send/i.test(near) ? [...near.matchAll(SENT_TO)].map((m) => m[1]!) : [];
}

/** Reads Teletalk's two-message payment. Returns nothing unless both messages are given and agree. */
export function extractSms(reading: Reading): Finding<SmsPayment> | null {
  const messages = (pattern: RegExp) =>
    [...reading.text.matchAll(pattern)].filter((m) => !RESERVED.has(m[1]!)).map((m) => ({ code: m[1]!, at: m.index, numbers: destinations(reading.text, m.index + m[0].length) }));
  const one = messages(FIRST_SMS).filter((m) => m.numbers.length > 0);
  const two = messages(SECOND_SMS).filter((m) => m.numbers.length > 0);
  if (one.length === 0 || two.length === 0) return null;
  const codes = new Set([...one, ...two].map((m) => m.code));
  const numbers = new Set([...one, ...two].map((m) => m.numbers[0]!));
  if (codes.size !== 1 || numbers.size !== 1) return null;
  return reading.find({ code: one[0]!.code, number: one[0]!.numbers[0]! }, one[0]!.at);
}

/** Hours allowed for paying after submitting the form. */
export function extractPayWithin(reading: Reading): Finding<number> | null {
  const found = [...reading.text.matchAll(/(?<![\d:.])(\d{2,3})\s*(?:\([^)]{0,16}\)\s*)?ঘ(?!টিক)[^\s]*/g)].filter((m) => Number(m[1]) >= 12 && Number(m[1]) % 12 === 0);
  if (new Set(found.map((m) => m[1])).size !== 1) return null;
  return reading.find(Number(found[0]![1]), found[0]!.index);
}
