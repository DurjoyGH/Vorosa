import { withPdf } from "@/lib/extractors/pdf";
import { createOcrEngine } from "./engine";
import { readPageImage } from "./page-image";
import { OcrInterrupted, readPage } from "./read-page";
import type { ScanReader } from "./read-scans";

const MAX_PAGES = 15;

/** Reads scans with the local OCR engine. One reader handles one scan at a time. */
export async function createScanReader(): Promise<ScanReader> {
  const engine = await createOcrEngine();
  return {
    read: (bytes, from, onPage, shouldStop) =>
      withPdf(bytes, async (doc) => {
        const count = Math.min(doc.numPages, MAX_PAGES);
        try {
          for (let index = from; index < count && !shouldStop(); index++) {
            const image = await readPageImage(doc, index + 1);
            await onPage(image && (await readPage(engine, image, shouldStop)), count);
          }
        } catch (error) {
          if (!(error instanceof OcrInterrupted)) throw error;
        }
      }),
    close: () => engine.close(),
  };
}
