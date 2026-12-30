import { copyFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createWorker, PSM, type Worker } from "tesseract.js";
import { type Gray, toPgm } from "./raster";

export interface OcrWord {
  text: string;
  /** 0 to 100, as reported by the engine. */
  confidence: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

export interface OcrEngine {
  read(image: Gray): Promise<OcrWord[]>;
  /** The page as lines of text, each with the mean confidence of its words. */
  readLines(image: Gray): Promise<[text: string, confidence: number][]>;
  close(): Promise<void>;
}

type Language = "ben" | "eng";
const dataFolder = (language: Language) => path.join(process.cwd(), "node_modules", "@tesseract.js-data", language, "4.0.0_best_int");

/** Tesseract takes all languages from one folder, but npm installs one folder for each. */
async function gatherLanguages(languages: Language[]): Promise<{ folder: string; remove: () => Promise<void> }> {
  if (languages.length === 1) return { folder: dataFolder(languages[0]!), remove: async () => {} };
  const folder = await mkdtemp(path.join(tmpdir(), "ocr-languages-"));
  await Promise.all(languages.map((l) => copyFile(path.join(dataFolder(l), `${l}.traineddata.gz`), path.join(folder, `${l}.traineddata.gz`))));
  return { folder, remove: () => rm(folder, { recursive: true, force: true }) };
}

/** Starts Tesseract with language data installed from npm, so nothing is fetched and no file leaves the server. */
export async function createOcrEngine({ timeoutMs = 45_000, languages = ["ben"] as Language[] } = {}): Promise<OcrEngine> {
  const data = await gatherLanguages(languages);
  const worker: Worker = await createWorker(languages.join("+"), 1, {
    langPath: data.folder,
    cacheMethod: "none",
    gzip: true,
    // Without a handler the library also throws outside the promise, which would end the process.
    errorHandler: () => {},
  }).finally(data.remove);
  await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, user_defined_dpi: "300" });
  const lines = async (image: Gray) => {
    let timer: NodeJS.Timeout | undefined;
    // A worker that dies while reading never answers.
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("OCR timed out")), timeoutMs); });
    const reading = worker.recognize(Buffer.from(toPgm(image)), {}, { blocks: true, text: false })
      .catch((error) => { throw new Error(`OCR failed: ${error instanceof Error ? error.message : String(error)}`); });
    const { data } = await Promise.race([reading, timeout]).finally(() => clearTimeout(timer));
    return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
  };
  return {
    read: async (image) => (await lines(image)).flatMap((l) => l.words.map((w) => ({ text: w.text, confidence: w.confidence, box: w.bbox }))),
    readLines: async (image) =>
      (await lines(image)).filter((l) => l.words.length > 0).map((l) => [l.words.map((w) => w.text).join(" "), Math.round(l.words.reduce((sum, w) => sum + w.confidence, 0) / l.words.length)]),
    async close() {
      await worker.terminate();
    },
  };
}
