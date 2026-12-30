import { locatePositions, type TableRow } from "@/lib/extractors/circular-table";
import type { CircularPosition, OcrCell, OcrPage } from "@/lib/types";

/** Joins a cell's words, dropping border remnants read as marks at either end. */
export const cellText = (cell: OcrCell) =>
  cell.words.map((w) => w[0]).join(" ").replace(/^[^\p{L}\p{N}(]+/u, "").replace(/[|৷!\s]+$/u, "");

/** National pay scale of grades 13 to 20, as printed in every circular examined. */
const PAY_SCALE: Record<number, readonly [number, number]> = {
  13: [24000, 58000], 14: [23500, 56800], 15: [22800, 55200], 16: [21900, 52900],
  17: [21400, 51900], 18: [21000, 50900], 19: [20500, 49600], 20: [20000, 48400],
};

/** Digits are easily misread, so grade and pay are kept only when they confirm each other. */
function confirmedPay({ grade, payMin, payMax }: CircularPosition): Pick<CircularPosition, "grade" | "payMin" | "payMax"> {
  const scale = grade === null ? undefined : PAY_SCALE[grade];
  return scale && scale[0] === payMin && scale[1] === payMax ? { grade, payMin, payMax } : { grade: null, payMin: null, payMax: null };
}

/** Turns scanned tables into posts, using the same parser as text circulars and keeping the reading evidence. */
export function scannedPositions(pages: (OcrPage | null)[]): CircularPosition[] {
  const tables = pages.map((p): TableRow[] => (p?.rows ?? []).map((r) => r.cells.map((c) => c.map(cellText))));
  const { positions, educationColumn } = locatePositions(tables, { scanned: true });
  return positions.map(({ parts, position }) => {
    const cells = parts.flatMap(({ page, row }) => pages[page]!.rows[row]!.cells[educationColumn] ?? []).filter((c) => c.words.length > 0 || c.unread > 0);
    const last = parts.at(-1)!;
    const next = last.page + 1;
    const complete =
      !pages[last.page]!.rows[last.row]!.nearBottom || next >= pages.length ||
      positions.some((p) => p.parts[0]!.page === next && p.parts[0]!.row === 0) || parts.length > 1;
    return {
      ...position,
      ...confirmedPay(position),
      ocr: {
        first: cells.flatMap((c) => c.words),
        second: cells.length > 0 && cells.every((c) => c.second) ? cells.flatMap((c) => c.second!) : null,
        unread: Math.max(0, ...cells.map((c) => c.unread)),
        complete,
      },
    };
  });
}
