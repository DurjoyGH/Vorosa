import { describe, expect, it } from "vitest";
import { evaluateJob } from "@/lib/eligibility/evaluate";
import { DEGREE_WORDS, KNOWN_WORDS, distance, isKnownWord } from "@/lib/ocr/vocabulary";
import type { CircularPosition, OcrWordReading } from "@/lib/types";

const HSC = "(ক) কোনো স্বীকৃত বোর্ড হতে উচ্চ মাধ্যমিক সার্টিফিকেট বা সমমানের পরীক্ষায় উত্তীর্ণ;";
const DEGREE = "কোনো স্বীকৃত বিশ্ববিদ্যালয় হতে স্নাতক বা সমমানের ডিগ্রি";
const words = (text: string, confidence = 93): OcrWordReading[] => text.split(" ").map((t) => [t, confidence]);

function scanned(first: OcrWordReading[], options: { second?: OcrWordReading[] | null; unread?: number; complete?: boolean; position?: Partial<CircularPosition> } = {}) {
  const position: CircularPosition = {
    serial: 1, title: "অফিস সহকারী কাম-কম্পিউটার মুদ্রাক্ষরিক", vacancy: 4, grade: 16, payMin: 21900, payMax: 52900,
    educationText: first.map((w) => w[0]).join(" "), otherText: "গ্রেড-১৬",
    ocr: { first, second: options.second === undefined ? first : options.second, unread: options.unread ?? 0, complete: options.complete ?? true },
    ...options.position,
  };
  return { textKind: "scanned" as const, positions: [position], ocrDone: true };
}
const job = { title: "Office Assistant", titleBn: "অফিস সহকারী কাম-কম্পিউটার মুদ্রাক্ষরিক", vacancy: 4 };
const uncertain = { status: "needs_review", reason: "ocr_uncertain" };

describe("eligibility from a scanned circular", () => {
  it("accepts a clear reading that both passes agree on", () => {
    expect(evaluateJob(job, scanned(words(HSC)))).toMatchObject({ status: "eligible", minimumEducation: "hsc" });
  });
  it("rejects a clearly read degree requirement", () => {
    expect(evaluateJob(job, scanned(words(DEGREE)))).toMatchObject({ status: "not_eligible", minimumEducation: "bachelor" });
  });
  it("waits for OCR before judging a scan", () => {
    expect(evaluateJob(job, { textKind: "scanned", positions: [] })).toMatchObject({ status: "needs_review", reason: "scanned_circular" });
  });

  // Real misreadings of স্নাতক, some reported with 79-86% confidence.
  it.each(["রাতক", "র্লাতক", "য্নাতক", "সাতক", "স্লাতক", "ম্নাতক", "ডিগ্রি", "8110810"])("never publishes when an unknown word such as %s appears", (word) => {
    const text = words(`${HSC} অথবা ${word} পাস`);
    const result = evaluateJob(job, scanned(text));
    expect(result.status).toBe("needs_review");
    // One clean pass is not enough either.
    expect(evaluateJob(job, scanned(words(HSC), { second: text })).status).toBe("needs_review");
    expect(evaluateJob(job, scanned(text, { second: words(HSC) })).status).toBe("needs_review");
  });
  it("needs review when the two passes name different levels", () => {
    expect(evaluateJob(job, scanned(words(HSC), { second: words(HSC.replace("উচ্চ ", "")) }))).toMatchObject(uncertain);
  });
  it("needs review without a second pass", () => {
    expect(evaluateJob(job, scanned(words(HSC), { second: null }))).toMatchObject(uncertain);
  });
  it("needs review when ink was left unread, as when a whole line is dropped", () => {
    expect(evaluateJob(job, scanned(words(HSC), { unread: 0.12 }))).toMatchObject(uncertain);
  });
  it("needs review when overall confidence is low", () => {
    // The words that name the level are clear, so only the overall confidence can stop this one.
    const faint = words(HSC).map(([t]): OcrWordReading => [t, /মাধ্যমিক|উচ্চ/.test(t) ? 90 : 65]);
    expect(evaluateJob(job, scanned(faint))).toMatchObject(uncertain);
  });
  it("needs review when the word naming the level is doubtful", () => {
    const doubtful = words(HSC).map(([t, c]): OcrWordReading => [t, t === "মাধ্যমিক" ? 45 : c]);
    expect(evaluateJob(job, scanned(doubtful))).toMatchObject(uncertain);
  });
  it("needs review when the row may continue on an unread page", () => {
    expect(evaluateJob(job, scanned(words(HSC), { complete: false }))).toMatchObject(uncertain);
  });
  it("needs review when the scan does not confirm the vacancy", () => {
    expect(evaluateJob(job, scanned(words(HSC), { position: { vacancy: null } })).status).toBe("needs_review");
    expect(evaluateJob({ ...job, vacancy: null }, scanned(words(HSC))).status).toBe("needs_review");
  });
  it("needs review when the title is only roughly similar", () => {
    expect(evaluateJob(job, scanned(words(HSC), { position: { title: "অফিস সহকারী মুদ্রাক্ষর" } })).status).toBe("needs_review");
  });
  it("does not hide a job as ineligible on a doubtful reading", () => {
    expect(evaluateJob(job, scanned(words(DEGREE, 50)))).toMatchObject(uncertain);
    expect(evaluateJob(job, scanned(words(DEGREE), { second: words(HSC) }))).toMatchObject(uncertain);
  });
  it("sends a circular used by two organisations to review, scanned or not", () => {
    expect(evaluateJob(job, { ...scanned(words(HSC)), organizations: ["a", "b"] })).toMatchObject({ status: "needs_review", reason: "circular_mismatch" });
    expect(evaluateJob(job, { ...scanned(words(HSC)), organizations: ["a"] }).status).toBe("eligible");
  });
});

describe("known words", () => {
  it("contains no word that hints at a degree", () => {
    for (const w of DEGREE_WORDS) expect(isKnownWord(w), w).toBe(false);
  });
  it("tolerates one wrong character only far away from any degree word", () => {
    expect(isKnownWord("সারটিফিকেট")).toBe(true);
    expect(isKnownWord("সাটিফিকেট")).toBe(true);
    for (const known of KNOWN_WORDS) {
      const near = DEGREE_WORDS.find((d) => distance(known, d) <= 2);
      if (near) expect(isKnownWord(near), `${known} ~ ${near}`).toBe(false);
    }
  });
});
