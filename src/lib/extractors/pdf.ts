import path from "node:path";

type PdfJs = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
export type PdfDocument = Awaited<ReturnType<PdfJs["getDocument"]>["promise"]>;
export type Matrix = [number, number, number, number, number, number];
export interface OperatorList {
  fnArray: number[];
  argsArray: unknown[][];
}

let pdfjsPromise: Promise<PdfJs> | undefined;

/** PDF.js touches these browser classes on load, but reading text and images never uses them. */
export function loadPdfJs(): Promise<PdfJs> {
  const g = globalThis as Record<string, unknown>;
  g.DOMMatrix ??= class {};
  g.Path2D ??= class {};
  return (pdfjsPromise ??= import("pdfjs-dist/legacy/build/pdf.mjs"));
}

/** Opens a PDF for the duration of `read`. Throws when the bytes are not a readable PDF. */
export async function withPdf<T>(data: Uint8Array, read: (doc: PdfDocument, pdfjs: PdfJs) => Promise<T>): Promise<T> {
  if (!new TextDecoder("latin1").decode(data.subarray(0, 1024)).includes("%PDF-")) throw new Error("File is not a PDF");
  const pdfjs = await loadPdfJs();
  const assets = path.join(process.cwd(), "node_modules", "pdfjs-dist");
  const task = pdfjs.getDocument({
    data,
    cMapUrl: `${path.join(assets, "cmaps")}/`,
    cMapPacked: true,
    standardFontDataUrl: `${path.join(assets, "standard_fonts")}/`,
    wasmUrl: `${path.join(assets, "wasm")}/`,
    // Node has neither class; PDF.js then hands back plain pixels.
    isOffscreenCanvasSupported: false,
    isImageDecoderSupported: false,
    verbosity: pdfjs.VerbosityLevel.ERRORS,
  });
  try {
    return await read(await task.promise, pdfjs);
  } finally {
    await task.destroy();
  }
}

const multiply = (m: Matrix, n: ArrayLike<number>): Matrix => [
  m[0] * n[0]! + m[2] * n[1]!, m[1] * n[0]! + m[3] * n[1]!,
  m[0] * n[2]! + m[2] * n[3]!, m[1] * n[2]! + m[3] * n[3]!,
  m[0] * n[4]! + m[2] * n[5]! + m[4], m[1] * n[4]! + m[3] * n[5]! + m[5],
];

/** Visits every drawing operation with the transformation in force. */
export function walkOperators(ops: OperatorList, OPS: PdfJs["OPS"], visit: (fn: number, args: unknown[] | null, matrix: Matrix) => void): void {
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  ops.fnArray.forEach((fn, i) => {
    const args = ops.argsArray[i] ?? null;
    if (fn === OPS.save) stack.push(matrix);
    else if (fn === OPS.restore) matrix = stack.pop() ?? matrix;
    else if (fn === OPS.transform && args) matrix = multiply(matrix, args as unknown as number[]);
    else visit(fn, args, matrix);
  });
}
