import { similarity } from "@/lib/eligibility/match-position";
import { extractDocuments } from "./extract-documents";
import { extractImageSpecs } from "./extract-image-specs";
import { extractFees, extractPayWithin, extractSms } from "./extract-payment";
import { extractSchedule } from "./extract-schedule";
import { extractNotes, extractSteps } from "./extract-steps";
import { type Reading, toReading } from "./reading";
import type { ApplicationGuide, GuideReading, InstructionPage } from "./types";
import { checkReadings, stateOf, unverifiedSections } from "./validate-guide";

/** Raise this when extraction rules change: guides are then rebuilt from the stored page text. */
export const GUIDE_VERSION = 2;

export type SerialTitle = { serial: number; title: string };

/** Serial numbers that stand beside their own post's title. Rows are counted in a scan, so a missed row would shift them. */
function confirmedSerials(reading: Reading, posts: SerialTitle[]): number[] {
  return posts.filter(({ serial, title }) =>
    reading.lines.some(({ text }) => {
      const m = /^[^\p{L}\p{N}]{0,3}0?(\d{1,2})\s*[^\p{L}\p{N}]{0,4}\s*(\p{L}.*)$/u.exec(text);
      return m !== null && Number(m[1]) === serial && title.length >= 4 && similarity(m[2]!.slice(0, title.length + 2), title) >= 0.8;
    }),
  ).map((p) => p.serial);
}

function extractFrom(reading: Reading, posts: SerialTitle[]): GuideReading {
  const mention = (pattern: RegExp) => {
    const at = reading.text.search(pattern);
    return at === -1 ? undefined : reading.find(null, at).page;
  };
  const { fees, unclearPage } = extractFees(reading);
  return {
    hosts: [...new Set([...reading.text.matchAll(/([a-z0-9-]{2,30})\.teletalk\.com/gi)].map((m) => m[1]!.toLowerCase()))].filter((h) => h !== "alljobs" && h !== "www"),
    ...extractSchedule(reading),
    ...extractImageSpecs(reading),
    payWithinHours: extractPayWithin(reading),
    fees,
    unclearFeePage: unclearPage,
    sms: extractSms(reading),
    documents: extractDocuments(reading),
    steps: extractSteps(reading),
    notes: extractNotes(reading),
    mentioned: {
      dates: mention(/শেষ তারিখ ও সময়|শেষ তারিখ/),
      size: mention(/pixel|পিক্সেল/i),
      kb: mention(/সাইজ,? (?:সর্বোচ্চ|\d)|\d\s*kb/i),
      fee: mention(/ফি বাবদ/),
      sms: mention(/(?<!\d)16222(?!\d)/),
    },
    serials: confirmedSerials(reading, posts),
  };
}

/** Builds the guide shared by all posts of a circular from its stored page text. */
export function buildGuide(pages: InstructionPage[], method: ApplicationGuide["method"], posts: SerialTitle[], now: Date): ApplicationGuide {
  const instructions = method === "ocr" ? pages.map((p) => (p.readings.length > 1 ? p : { ...p, readings: [] })) : pages;
  const count = method === "ocr" ? Math.max(1, ...pages.map((p) => p.readings.length)) : 1;
  const readings = Array.from({ length: count }, (_, i) => extractFrom(toReading(count > 1 ? instructions : pages, i), posts));
  // A post's row usually stands on a page that holds no instructions and was read once.
  readings[0]!.serials = confirmedSerials(toReading(pages, 0), posts);
  const checked = checkReadings(readings, method);
  const used = [checked.closesAt, checked.photoSize, checked.signatureSize, checked.sms, checked.payWithinHours, ...checked.fees, ...checked.documents, ...checked.steps, ...checked.notes].filter((f) => f !== null);
  const known = used.filter((f) => f.confidence > 0);
  const general = checked.fees.find((f) => f.value?.group === "general") ?? null;
  return {
    version: GUIDE_VERSION,
    ...checked,
    state: stateOf(unverifiedSections(checked, general, checked.closesAt?.state === "verified")),
    confidence: method === "ocr" && known.length > 0 ? Math.round(known.reduce((sum, f) => sum + f.confidence, 0) / known.length) : null,
    pages: [...new Set(used.map((f) => f.page))].sort((a, b) => a - b),
    createdAt: now,
  };
}
