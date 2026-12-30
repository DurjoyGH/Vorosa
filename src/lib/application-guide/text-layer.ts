import { withPdf } from "@/lib/extractors/pdf";
import type { InstructionPage, ReadLine } from "./types";

const MAX_PAGES = 15;
const SAME_LINE = 3;
const WORD_GAP = 1.5;

interface Piece {
  x: number;
  end: number;
  text: string;
}

/** Reads the lines of a PDF's text layer from top to bottom. */
export function readPdfText(bytes: Uint8Array): Promise<InstructionPage[]> {
  return withPdf(bytes, async (doc) => {
    const pages: InstructionPage[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const { items } = await page.getTextContent();
      const lines: { y: number; pieces: Piece[] }[] = [];
      for (const item of items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [x, y] = [item.transform[4] as number, item.transform[5] as number];
        let line = lines.find((l) => Math.abs(l.y - y) < SAME_LINE);
        if (!line) lines.push((line = { y, pieces: [] }));
        // Some programs print a word twice, slightly shifted, to make it look bold.
        if (line.pieces.some((p) => p.text === item.str && Math.abs(p.x - x) < 1)) continue;
        line.pieces.push({ x, end: x + item.width, text: item.str });
      }
      const text = lines.sort((a, b) => b.y - a.y).map(({ pieces }): ReadLine => {
        pieces.sort((a, b) => a.x - b.x);
        return [pieces.map((p, i) => (i > 0 && p.x - pieces[i - 1]!.end > WORD_GAP ? " " : "") + p.text).join(""), 100];
      });
      pages.push({ page: n, readings: [text] });
      page.cleanup();
    }
    return pages;
  });
}
