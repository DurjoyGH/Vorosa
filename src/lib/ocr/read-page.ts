import { type Rect, tableCells } from "@/lib/extractors/circular-table";
import { findLevels, squash } from "@/lib/eligibility/classifier";
import type { OcrCell, OcrPage, OcrWordReading } from "@/lib/types";
import type { OcrEngine, OcrWord } from "./engine";
import { PX_PER_POINT } from "./page-image";
import { type Bitmap, binarize, type Gray, resizeTo } from "./raster";
import { detectRules } from "./rules";

/** Pixels cut off each side of a cell to leave its borders out. */
const INSET = 7;
const PADDING = 16;
const MIN_CELL = 12;
const MAX_COLUMNS = 12;
/** The second reading uses a different scale, which changes what the engine gets wrong. */
const SECOND_SCALE = 0.75;
const PAGE_END = 0.12;

/** Thrown between cells when the time for this run is over. */
export class OcrInterrupted extends Error {}

function cut<T extends Gray | Bitmap>(image: T, rect: Rect, background: number): T | null {
  const x0 = Math.max(0, Math.round(rect.left * PX_PER_POINT) + INSET);
  const x1 = Math.min(image.width, Math.round(rect.right * PX_PER_POINT) - INSET);
  const y0 = Math.max(0, Math.round(image.height - rect.top * PX_PER_POINT) + INSET);
  const y1 = Math.min(image.height, Math.round(image.height - rect.bottom * PX_PER_POINT) - INSET);
  if (x1 - x0 < MIN_CELL || y1 - y0 < MIN_CELL) return null;
  const width = x1 - x0 + 2 * PADDING;
  const height = y1 - y0 + 2 * PADDING;
  const data = new Uint8Array(width * height).fill(background);
  for (let y = y0; y < y1; y++) data.set(image.data.subarray(y * image.width + x0, y * image.width + x1), (y - y0 + PADDING) * width + PADDING);
  return { ...image, width, height, data };
}

/** Share of the ink that lies outside every recognised word: a dropped line shows up here, not in the confidence. */
export function unreadShare(ink: Bitmap, words: Pick<OcrWord, "box">[]): number {
  let total = 0;
  let unread = 0;
  for (let y = 0; y < ink.height; y++) {
    const line = words.filter(({ box }) => y >= box.y0 - 8 && y <= box.y1 + 8);
    for (let x = 0; x < ink.width; x++) {
      if (!ink.data[y * ink.width + x]) continue;
      total++;
      if (!line.some(({ box }) => x >= box.x0 - 4 && x <= box.x1 + 4)) unread++;
    }
  }
  return total === 0 ? 0 : unread / total;
}

const readings = (words: OcrWord[]) => words.filter((w) => w.text.trim()).map((w): OcrWordReading => [w.text.trim(), Math.round(w.confidence)]);

async function readCell(engine: OcrEngine, image: Gray, ink: Bitmap, rect: Rect): Promise<OcrCell> {
  const crop = cut(image, rect, 255);
  const cropInk = cut(ink, rect, 0);
  if (!crop || !cropInk) return { words: [], second: null, unread: 0 };
  const found = await engine.read(crop);
  const words = readings(found);
  // Only a cell that names a level can decide eligibility, so only that one is read twice.
  const decides = findLevels(squash(words.map((w) => w[0]).join(" "))).length > 0;
  const second = decides ? readings(await engine.read(resizeTo(crop, Math.round(crop.width * SECOND_SCALE)))) : null;
  return { words, second, unread: Math.round(unreadShare(cropInk, found) * 1000) / 1000 };
}

/** Reads the ruled tables of a scanned page cell by cell, so text can never leak between posts. */
export async function readPage(engine: OcrEngine, image: Gray, shouldStop: () => boolean = () => false): Promise<OcrPage> {
  const ink = binarize(image);
  const cache = new Map<string, OcrCell>();
  const rows: OcrPage["rows"] = [];
  for (const row of tableCells(detectRules(ink, PX_PER_POINT))) {
    if (row.length > MAX_COLUMNS) continue;
    const cells: OcrCell[][] = [];
    for (const parts of row) {
      const read: OcrCell[] = [];
      for (const rect of parts) {
        const key = Object.values(rect).join();
        let cell = cache.get(key);
        if (!cell) {
          if (shouldStop()) throw new OcrInterrupted("Out of time while reading a page");
          cell = await readCell(engine, image, ink, rect);
          cache.set(key, cell);
        }
        read.push(cell);
      }
      cells.push(read);
    }
    const bottom = Math.min(...row.flat().map((r) => r.bottom));
    rows.push({ cells, nearBottom: bottom * PX_PER_POINT < image.height * PAGE_END });
  }
  return { rows };
}
