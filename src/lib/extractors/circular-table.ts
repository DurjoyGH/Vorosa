import { findLevels, squash } from "@/lib/eligibility/classifier";
import { toAsciiDigits } from "@/lib/text";
import type { CircularPosition } from "@/lib/types";

export interface PageLayout {
  items: { text: string; x: number; y: number; width: number }[];
  horizontal: { y: number; from: number; to: number }[];
  vertical: { x: number; from: number; to: number }[];
}

/** Lines closer than this (in points) are the two edges of one border. */
const MERGE = 4;
const MIN_TABLE_HEIGHT = 40;

function merge(values: number[]): number[] {
  const out: number[] = [];
  for (const v of [...values].sort((a, b) => a - b)) if (out.length === 0 || v - out.at(-1)! > MERGE) out.push(v);
  return out;
}

interface Span {
  x: number;
  from: number;
  to: number;
}

/** Joins the per-cell border segments of each vertical line into continuous spans. */
function verticalSpans(page: Pick<PageLayout, "vertical">): Span[] {
  return merge(page.vertical.map((v) => v.x)).flatMap((x) => {
    const spans: Span[] = [];
    const segments = page.vertical.filter((v) => v.x >= x && v.x - x <= MERGE).sort((a, b) => a.from - b.from);
    for (const s of segments) {
      const last = spans.at(-1);
      if (last && s.from - last.to <= MERGE) last.to = Math.max(last.to, s.to);
      else spans.push({ x, from: s.from, to: s.to });
    }
    return spans.filter((s) => s.to - s.from >= MIN_TABLE_HEIGHT);
  });
}

/** Groups vertical lines that stand side by side, because one page may hold several tables. */
function findTables(page: Pick<PageLayout, "vertical">): { columns: number[]; from: number; to: number }[] {
  const tables: { spans: Span[]; from: number; to: number }[] = [];
  for (const span of verticalSpans(page).sort((a, b) => b.to - b.from - (a.to - a.from))) {
    const table = tables.find((t) => {
      const overlap = Math.min(t.to, span.to) - Math.max(t.from, span.from);
      return overlap >= (span.to - span.from) * 0.9 && overlap >= (t.to - t.from) * 0.5;
    });
    if (table) table.spans.push(span);
    else tables.push({ spans: [span], from: span.from, to: span.to });
  }
  return tables
    .sort((a, b) => b.to - a.to)
    .map((t) => ({ columns: merge(t.spans.map((s) => s.x)), from: t.from, to: t.to }));
}

function cellText(items: PageLayout["items"]): string {
  const lines: { y: number; items: PageLayout["items"] }[] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) < 3);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  return lines
    .map((l) => {
      let out = "";
      let end: number | null = null;
      for (const i of l.items.sort((a, b) => a.x - b.x)) {
        if (end !== null && i.x - end > 1.5) out += " ";
        out += i.text;
        end = i.x + i.width;
      }
      return out;
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts a text run that crosses a column border at the space nearest to that border. */
function splitAtBorders(item: PageLayout["items"][number], columns: number[]): PageLayout["items"] {
  const border = columns.find((x) => x > item.x + 4 && x < item.x + item.width - 4);
  if (border === undefined) return [item];
  const ideal = ((border - item.x) / item.width) * item.text.length;
  let cut = -1;
  for (let i = item.text.indexOf(" "); i !== -1; i = item.text.indexOf(" ", i + 1)) {
    if (cut === -1 || Math.abs(i - ideal) < Math.abs(cut - ideal)) cut = i;
  }
  if (cut <= 0 || cut >= item.text.length - 1) return [item];
  const right = { ...item, text: item.text.slice(cut + 1), x: border, width: item.x + item.width - border };
  return [{ ...item, text: item.text.slice(0, cut), width: border - item.x }, ...splitAtBorders(right, columns)];
}

export interface Rect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Locates every table cell from the ruling lines. A cell is a list of parts,
 * because one post's vacancy cell may be ruled into several offices. A cell shared
 * by several posts is returned whole for each of them, never cut at the row border.
 */
export function tableCells(page: Pick<PageLayout, "horizontal" | "vertical">): Rect[][][] {
  return findTables(page).flatMap(({ columns, from, to }) => {
    if (columns.length < 4) return [];
    const bordersAt = (x: number) =>
      merge(page.horizontal.filter((h) => h.from <= x && h.to >= x && h.y >= from - MERGE && h.y <= to + MERGE).map((h) => h.y)).reverse();
    const perColumn = columns.slice(0, -1).map((left, c) => bordersAt((left + columns[c + 1]!) / 2));
    const rows = perColumn[0]!;
    return rows.slice(0, -1).map((top, r) => {
      const bottom = rows[r + 1]!;
      return columns.slice(0, -1).map((left, c) => {
        const borders = perColumn[c]!;
        const start = borders.findLast((y) => y >= top - MERGE) ?? top;
        const end = borders.find((y) => y <= bottom + MERGE) ?? bottom;
        const edges = [start, ...borders.filter((y) => y < start && y > end), end];
        return edges.slice(0, -1).map((y, i) => ({ left, right: columns[c + 1]!, top: y, bottom: edges[i + 1]! }));
      });
    });
  });
}

/** One table row; each cell keeps the text of its ruled parts. */
export type TableRow = string[][];

/** Fills the cells with the page's text, so text can never leak between posts. */
function gridRows(page: PageLayout): TableRow[] {
  return tableCells(page).map((row) => {
    const columns = [...row.map((cell) => cell[0]!.left), row.at(-1)![0]!.right];
    const parts = row.flat();
    const [top, bottom] = [Math.max(...parts.map((p) => p.top)), Math.min(...parts.map((p) => p.bottom))];
    const inRow = page.items.filter((i) => i.y < top && i.y > bottom).flatMap((i) => splitAtBorders(i, columns));
    return row.map((cell) =>
      cell.map((part) => cellText(inRow.filter((i) => i.x + 2 >= part.left && i.x + 2 < part.right && i.y < part.top && i.y > part.bottom))),
    );
  });
}

const PAY = /(\d{1,2},?\d{3})\s*[-–]\s*(\d{2,3},?\d{3})/;

const serialOf = (cell: string) => {
  const m = /^\D{0,1}0*(\d{1,3})\s*[.।)]?$/.exec(toAsciiDigits(cell).trim());
  return m ? Number(m[1]) : null;
};

/** A vacancy cell is a small number, optionally followed by the number in words. */
const vacancyOf = (cell: string) => {
  const m = /^0*(\d{1,4})(?!\d)(?!\s*[-–,.]\s*\d)/.exec(toAsciiDigits(cell).trim());
  const count = m ? Number(m[1]) : 0;
  return count > 0 && cell.length <= 30 ? count : null;
};

/** The post's name ends where its grade or pay scale begins. */
const titleOf = (cell: string) => {
  const ascii = toAsciiDigits(cell);
  const stops = [ascii.search(PAY), ascii.indexOf("("), ascii.search(/\S*টাকা|(?<=\s)টা\s*[:ঃ]|\S*বেতন|\[?গ্রেড\s*[-–]?\s*(?:1\d|20)(?!\d)/)].filter((i) => i > 0);
  return cell.slice(0, stops.length ? Math.min(...stops) : undefined).trim();
};

const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0;

const join = (cell: string[] | undefined) => (cell ?? []).filter(Boolean).join(" ");

/** Reads the posts listed in a circular. Returns nothing when no ruled table is found. */
export const parsePositions = (pages: PageLayout[]): CircularPosition[] => positionsFromRows(pages.map(gridRows));

export interface LocatedPosition {
  /** Rows the post was read from: more than one when it continues on the next page. */
  parts: { page: number; row: number }[];
  position: CircularPosition;
}

export const positionsFromRows = (pages: TableRow[][]): CircularPosition[] => locatePositions(pages).positions.map((p) => p.position);

/**
 * Finds the rows that list posts and the column holding their requirement. In a scan the serial
 * number may be misread, so there a row with a title and a vacancy count is enough.
 */
export function locatePositions(pages: TableRow[][], { scanned = false } = {}): { positions: LocatedPosition[]; educationColumn: number } {
  const rows: { serial: number; parts: LocatedPosition["parts"]; cells: TableRow }[] = [];
  pages.forEach((page, pageIndex) => {
    page.forEach((cells, rowIndex) => {
      const first = join(cells[0]);
      const serial = serialOf(first);
      const last = rows.at(-1);
      const expected = (last?.serial ?? 0) + 1;
      const hasTitle = letters(join(cells[1])) >= 3;
      const sameTable = !last || last.cells.length === cells.length;
      if (scanned && hasTitle && sameTable && cells.slice(2).some((c) => c.some((part) => vacancyOf(part) !== null))) {
        rows.push({ serial: serial !== null && serial > expected && serial <= expected + 3 ? serial : expected, parts: [{ page: pageIndex, row: rowIndex }], cells });
      } else if (serial !== null && hasTitle) {
        // Serials restart in later tables (fees, grade scales); only the first run lists posts.
        if (serial === expected) rows.push({ serial, parts: [{ page: pageIndex, row: rowIndex }], cells });
      } else if (pageIndex > 0 && rowIndex === 0 && !first && last?.cells.length === cells.length) {
        // A row broken across two pages.
        last.cells = last.cells.map((c, i) => [...c, ...cells[i]!]);
        last.parts.push({ page: pageIndex, row: rowIndex });
      }
    });
  });
  const none = { positions: [], educationColumn: -1 };
  if (rows.length === 0) return none;

  const width = Math.max(...rows.map((r) => r.cells.length));
  const average = (c: number) => rows.reduce((sum, r) => sum + letters(join(r.cells[c])), 0) / rows.length;
  const candidates = Array.from({ length: Math.max(0, width - 2) }, (_, i) => i + 2);
  if (candidates.length === 0) return none;
  // Offices and districts can be longer than the requirement, so prefer the column that names qualifications.
  const qualifications = (c: number) => rows.filter((r) => findLevels(squash(join(r.cells[c]))).length > 0).length;
  const education = candidates.reduce((best, c) => {
    const difference = qualifications(c) - qualifications(best);
    return difference > 0 || (difference === 0 && average(c) > average(best)) ? c : best;
  });
  const vacancyHits = (c: number) => rows.filter((r) => (r.cells[c] ?? []).some((part) => vacancyOf(part) !== null)).length;
  const vacancy = candidates.filter((c) => c !== education).reduce<number | null>((best, c) => {
    const hits = vacancyHits(c);
    return hits > rows.length / 2 && (best === null || hits > vacancyHits(best)) ? c : best;
  }, null);

  const positions = rows.map(({ serial, parts: located, cells }) => {
    const other = cells.filter((_, i) => i !== 0 && i !== education).map(join);
    const ascii = toAsciiDigits(other.join(" "));
    const pay = PAY.exec(ascii);
    const number = (s: string) => Number(s.replace(",", ""));
    // The last one wins: "ড্রাইভার গ্রেড-২ (গ্রেড-১৬)" names the job grade first and the pay grade second.
    const grade = Number([...ascii.matchAll(/ড\s*[-–]\s*(\d{1,2})(?!\d)/g)].at(-1)?.[1] ?? 0);
    const parts = vacancy === null ? [] : (cells[vacancy] ?? []).map(vacancyOf).filter((v): v is number => v !== null);
    return {
      parts: located,
      position: {
        serial,
        title: titleOf(join(cells[1])),
        vacancy: parts.length === 1 ? parts[0]! : null,
        ...(parts.length > 1 ? { vacancyParts: parts } : {}),
        grade: grade >= 1 && grade <= 20 ? grade : null,
        payMin: pay ? number(pay[1]!) : null,
        payMax: pay ? number(pay[2]!) : null,
        educationText: join(cells[education]),
        otherText: other.join(" | "),
      },
    };
  });
  return { positions, educationColumn: education };
}
