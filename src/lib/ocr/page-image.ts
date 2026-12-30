import { type PdfDocument, loadPdfJs, walkOperators } from "@/lib/extractors/pdf";
import { binarize, estimateSkew, type Gray, resizeTo, rotate, toGray, turn } from "./raster";

/** Pixels per PDF point at which pages are read: 300 dpi. */
export const PX_PER_POINT = 2480 / 595;
const MIN_PAGE_SHARE = 0.6;
const DECODE_TIMEOUT_MS = 20_000;

interface PdfImage {
  width: number;
  height: number;
  kind: number;
  data: Uint8Array;
}

/** Decodes the scan that fills a page, upright and straightened. Null when the page is not one full-page image. */
export async function readPageImage(doc: PdfDocument, pageNumber: number): Promise<Gray | null> {
  const { OPS } = await loadPdfJs();
  const page = await doc.getPage(pageNumber);
  const ops = await page.getOperatorList();
  const [x0, y0, x1, y1] = page.view as [number, number, number, number];
  const pageArea = (x1 - x0) * (y1 - y0);
  let scan: { id: string; quarters: number; share: number } | null = null;
  walkOperators(ops, OPS, (fn, args, [a, b, c, d]) => {
    if (fn !== OPS.paintImageXObject || typeof args?.[0] !== "string") return;
    const determinant = a * d - b * c;
    const share = Math.abs(determinant) / pageArea;
    const angle = (Math.atan2(b, a) * 180) / Math.PI;
    const upright = Math.abs(angle - Math.round(angle / 90) * 90) < 1;
    if (determinant <= 0 || !upright || share < MIN_PAGE_SHARE || (scan && scan.share >= share)) return;
    scan = { id: args[0], quarters: page.rotate / 90 - Math.round(angle / 90), share };
  });
  const found = scan as { id: string; quarters: number } | null;
  if (!found) return null;

  const store = found.id.startsWith("g_") ? page.commonObjs : page.objs;
  let timer: NodeJS.Timeout | undefined;
  const image = await Promise.race([
    new Promise<PdfImage | null>((resolve) => store.get(found.id, resolve)),
    new Promise<null>((resolve) => { timer = setTimeout(resolve, DECODE_TIMEOUT_MS, null); }),
  ]).finally(() => clearTimeout(timer));
  if (!image?.data) return null;

  const upright = turn(toGray(image), found.quarters);
  page.cleanup();
  const shortSide = Math.round(595 * PX_PER_POINT);
  const width = upright.width <= upright.height ? shortSide : Math.round((shortSide * upright.width) / upright.height);
  const resized = resizeTo(upright, width);
  return rotate(resized, estimateSkew(binarize(resized)));
}
