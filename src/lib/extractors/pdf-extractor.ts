import type { CircularPosition } from "@/lib/types";
import { parsePositions, type PageLayout } from "./circular-table";
import { type loadPdfJs, type OperatorList, walkOperators, withPdf } from "./pdf";

/** Raise this when extraction changes: cached circulars are then downloaded and read again. */
export const EXTRACTOR_VERSION = 2;
const MAX_PAGES = 15;

/** `scanned` covers image-only pages and scanners' unreadable text layers. */
export type TextKind = "text" | "scanned" | "legacy_font" | "unreadable";

export interface ExtractedCircular {
  textKind: TextKind;
  pageCount: number;
  positions: CircularPosition[];
}

/** Collects thin horizontal and vertical shapes: the table's ruling lines. */
function readRules(ops: OperatorList, OPS: Awaited<ReturnType<typeof loadPdfJs>>["OPS"]): Pick<PageLayout, "horizontal" | "vertical"> {
  const horizontal: PageLayout["horizontal"] = [];
  const vertical: PageLayout["vertical"] = [];
  walkOperators(ops, OPS, (fn, args, matrix) => {
    const box = fn === OPS.constructPath ? (args?.[2] as ArrayLike<number> | null | undefined) : null;
    if (!box) return;
    const p = (x: number, y: number) => [matrix[0] * x + matrix[2] * y + matrix[4], matrix[1] * x + matrix[3] * y + matrix[5]] as const;
    const [ax, ay] = p(box[0]!, box[1]!);
    const [bx, by] = p(box[2]!, box[3]!);
    const [x0, x1, y0, y1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
    if (y1 - y0 < 2 && x1 - x0 > 8) horizontal.push({ y: (y0 + y1) / 2, from: x0, to: x1 });
    else if (x1 - x0 < 2 && y1 - y0 > 5) vertical.push({ x: (x0 + x1) / 2, from: y0, to: y1 });
  });
  return { horizontal, vertical };
}

const COMMON_ENGLISH = /\b(?:the|and|of|for|from|with|post|must|years?|degree|university|candidates?|application|experience|education|recognized)\b/gi;

/** Tells real text from a scanner's noise layer and from pre-Unicode (Bijoy) fonts. */
export function detectTextKind(text: string): TextKind {
  const bengali = text.match(/[\u0980-\u09ff]/g)?.length ?? 0;
  if (bengali >= 200) return "text";
  const legacy = text.match(/[‡†©¨ÿ¯Ö³¦]/g)?.length ?? 0;
  if (legacy >= 60) return "legacy_font";
  const words = text.match(/[a-z]{2,}/gi)?.length ?? 0;
  const known = text.match(COMMON_ENGLISH)?.length ?? 0;
  return known >= 25 && known / words > 0.12 ? "text" : "scanned";
}

/** Reads a circular's text layer and its table of posts. Throws when the file is not a readable PDF. */
export function extractCircular(data: Uint8Array): Promise<ExtractedCircular> {
  return withPdf(data, async (doc, { OPS }) => {
    const pages: PageLayout[] = [];
    let text = "";
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items = content.items.flatMap((item) =>
        "str" in item && item.str.trim() ? [{ text: item.str, x: item.transform[4] as number, y: item.transform[5] as number, width: item.width }] : [],
      );
      text += items.map((i) => i.text).join(" ") + "\n";
      const rules = items.length ? readRules(await page.getOperatorList(), OPS) : { horizontal: [], vertical: [] };
      pages.push({ items, ...rules });
      page.cleanup();
    }
    const textKind = detectTextKind(text);
    return { textKind, pageCount: doc.numPages, positions: textKind === "text" ? parsePositions(pages) : [] };
  });
}
