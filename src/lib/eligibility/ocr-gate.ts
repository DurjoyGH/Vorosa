import { isKnownWord } from "@/lib/ocr/vocabulary";
import { toAsciiDigits } from "@/lib/text";
import type { CircularPosition, OcrEvidence, OcrWordReading } from "@/lib/types";
import { classifyRequirement } from "./classifier";
import { type JobIdentity, titleScore, vacancyAgrees } from "./match-position";

/** Set from readings of 41 real scans; see README, "Scanned circulars". */
const MIN_CONFIDENCE = 80;
const MIN_LEVEL_CONFIDENCE = 70;
const MIN_NUMBER_CONFIDENCE = 70;
const MAX_UNREAD = 0.03;
const MIN_TITLE_SCORE = 0.85;

const LEVEL_WORD = /মাধ্য|উচ্চ|এইচ|এসএস|জেএস|অষ্টম|দশম|স্নাতক|বিশ্ববিদ্যালয়|ডিগ্র|ডিপ্লো/;
const LIST_MARKER = /^[ক-ছ]$/;

/** Mean confidence, weighted by word length so that stray marks count for little. */
export function meanConfidence(words: OcrWordReading[]): number {
  const total = words.reduce((n, [t]) => n + t.length, 0);
  return total === 0 ? 0 : words.reduce((n, [t, c]) => n + c * t.length, 0) / total;
}

/** Words that are not plainly part of a school-level requirement. */
export function unknownWords(words: OcrWordReading[]): string[] {
  return words.flatMap(([text, confidence]) =>
    text.replace(/৷/g, " ").split(/[^\p{L}\p{M}\p{N}\u200c\u200d$@#]+/u).filter(Boolean).filter((token) => {
      if (/^\d+$/.test(toAsciiDigits(token))) return token.length > 4 || confidence < MIN_NUMBER_CONFIDENCE;
      return !LIST_MARKER.test(token) && !isKnownWord(token);
    }),
  );
}

const clearLevels = (words: OcrWordReading[]) => words.every(([text, confidence]) => !LEVEL_WORD.test(text) || confidence >= MIN_LEVEL_CONFIDENCE);

/** The confidence shown for a scanned requirement: that of the weaker reading. */
export function ocrConfidence(ocr: OcrEvidence): number {
  return Math.round(Math.min(meanConfidence(ocr.first), ocr.second ? meanConfidence(ocr.second) : 0));
}

export type ReadingProblem = "incomplete" | "vacancy" | "title" | "confidence" | "disagreement" | "level_confidence" | "unknown_words";

/**
 * Finds the first reason not to rely on a verdict drawn from a scan, or null when every check
 * passes. School-level verdicts, which get published, face the strictest checks.
 */
export function readingProblem(job: JobIdentity, position: CircularPosition & { ocr: OcrEvidence }): ReadingProblem | null {
  const { first, second, unread, complete } = position.ocr;
  if (!second || !complete || unread > MAX_UNREAD) return "incomplete";
  if (job.vacancy === null || (position.vacancy === null && !position.vacancyParts) || !vacancyAgrees(job, position)) return "vacancy";
  if (titleScore(job, position) < MIN_TITLE_SCORE) return "title";
  if (ocrConfidence(position.ocr) < MIN_CONFIDENCE) return "confidence";

  const verdict = (words: OcrWordReading[]) => classifyRequirement(words.map((w) => w[0]).join(" "), position.otherText);
  const [a, b] = [verdict(first), verdict(second)];
  if (a.status !== b.status || a.minimumEducation !== b.minimumEducation) return "disagreement";
  if (!clearLevels(first) || !clearLevels(second)) return "level_confidence";
  if (a.status === "eligible" && unknownWords([...first, ...second]).length > 0) return "unknown_words";
  return null;
}
