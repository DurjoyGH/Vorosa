import { withPdf } from "@/lib/extractors/pdf";
import { createOcrEngine } from "@/lib/ocr/engine";
import { readPageImage } from "@/lib/ocr/page-image";
import { type Gray, resizeTo } from "@/lib/ocr/raster";
import { buildGuide, type SerialTitle } from "./extract-guide";
import { normalizeLine } from "./reading";
import type { InstructionPage, ReadLine } from "./types";

const MAX_PAGES = 15;
/** Each reading sees the page at another size, so that the same mistake is unlikely to repeat. */
const SCALES = [1, 0.75, 0.88, 0.62];
export const READINGS = SCALES.length;

/** Words that show a page holds application instructions. Only such pages are read more than once. */
const INSTRUCTIONS = /16222|user\s*id|pixel|upload|applicant'?s?\s*copy|teletalk|মৌখিক পরীক্ষার সময়|শেষ তারিখ|ফি বাবদ/i;
const holdsInstructions = (page: InstructionPage) => (page.readings[0] ?? []).some(([text]) => INSTRUCTIONS.test(normalizeLine(text)));

/** Chooses the next page of a scan to read. Null when nothing is left that could still improve the guide. */
export function nextReading(pages: InstructionPage[], pageCount: number | null, posts: SerialTitle[]): { page: number; reading: number } | null {
  if (pageCount === null || pages.length < pageCount) return { page: pages.length + 1, reading: 0 };
  const useful = pages.filter(holdsInstructions);
  if (useful.length === 0) return null;
  const done = Math.min(...useful.map((p) => p.readings.length));
  if (done >= READINGS) return null;
  const next = { page: useful.find((p) => p.readings.length === done)!.page, reading: done };
  if (done < 2 || useful.some((p) => p.readings.length > done)) return next;
  const guide = buildGuide(pages, "ocr", posts, new Date());
  const settled = [guide.photoSize, guide.signatureSize, guide.sms].every((f) => f?.state === "verified") && [guide.photoMaxKb, guide.signatureMaxKb].every((f) => f?.state !== "needs_review");
  return settled && guide.feesComplete ? null : next;
}

export interface OpenScan {
  pageCount: number;
  /** Lines of a page (from 1) in the given reading (from 0); empty when the page is not a scan. */
  read(page: number, reading: number): Promise<ReadLine[]>;
}

export interface InstructionReader {
  open<T>(bytes: Uint8Array, work: (scan: OpenScan) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** Reads whole pages of mixed Bengali and English text with the local OCR engine. */
export async function createInstructionReader(): Promise<InstructionReader> {
  const engine = await createOcrEngine({ languages: ["ben", "eng"], timeoutMs: 90_000 });
  return {
    open: (bytes, work) =>
      withPdf(bytes, async (doc) => {
        let current: { page: number; image: Gray | null } | null = null;
        return work({
          pageCount: Math.min(doc.numPages, MAX_PAGES),
          async read(page, reading) {
            if (current?.page !== page) current = { page, image: await readPageImage(doc, page) };
            const { image } = current;
            return image ? engine.readLines(resizeTo(image, Math.round(image.width * SCALES[reading]!))) : [];
          },
        });
      }),
    close: () => engine.close(),
  };
}
