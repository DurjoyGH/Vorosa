import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import type { SourceAdapter } from "@/lib/collectors";
import { collections } from "@/lib/db/collections";
import type { CircularDoc, CircularOcr, OcrPage } from "@/lib/types";
import { scannedPositions } from "./positions";

/** Raise this when reading changes: scans are then read again. */
export const OCR_VERSION = 1;
const MAX_ATTEMPTS = 3;

export interface ScanReader {
  /**
   * Reads pages from index `from` on and reports each one with the total page count.
   * Returns early, without an error, when `shouldStop` says so.
   */
  read(bytes: Uint8Array, from: number, onPage: (page: OcrPage | null, pageCount: number) => Promise<void>, shouldStop: () => boolean): Promise<void>;
  close(): Promise<void>;
}

export const newOcr = (): CircularOcr => ({ version: OCR_VERSION, state: "pending", pages: [], attempts: 0 });

export interface ScanRun {
  db: Db;
  adapter: SourceAdapter;
  createReader: () => Promise<ScanReader>;
  /** Scans read at the same time, each by its own engine. */
  readers: number;
  shouldStop: () => boolean;
  onDone: (circular: CircularDoc) => Promise<void>;
  onError: (error: unknown) => void;
}

/** Scans that posts still open for application depend on. */
async function pendingScans(db: Db, source: string): Promise<CircularDoc[]> {
  const { jobs, circulars } = collections(db);
  const urls = await jobs.distinct("circularUrl", { source, status: "active", circularUrl: { $ne: null } });
  return circulars.find({ source, urls: { $in: urls.filter((u) => u !== null) }, "ocr.state": "pending" }).sort({ "ocr.attempts": 1, bytes: 1 }).toArray();
}

/** Reads one scan as far as time allows, storing every finished page. Returns it when complete. */
async function readScan({ db, adapter, shouldStop }: ScanRun, reader: ScanReader, circular: CircularDoc): Promise<CircularDoc | null> {
  const { circulars } = collections(db);
  const filter = { _id: circular._id };
  const ocr = circular.ocr!.version === OCR_VERSION ? circular.ocr! : newOcr();
  // Counted before the work, so that a scan which crashes the process is not tried for ever.
  const attempts = ocr.attempts + 1;
  await circulars.updateOne(filter, { $set: { ocr: { ...ocr, attempts, state: attempts >= MAX_ATTEMPTS ? "failed" : "pending" } } });

  const bytes = await adapter.downloadCircular(circular.urls[0]!);
  if (createHash("sha256").update(bytes).digest("hex") !== circular._id) throw new Error("The circular changed at the source");
  const pages = [...ocr.pages];
  let total = Infinity;
  await reader.read(bytes, pages.length, async (page, pageCount) => {
    pages.push(page);
    total = pageCount;
    await circulars.updateOne(filter, { $set: { ocr: { version: OCR_VERSION, state: "pending", pages, attempts: 0 } } });
  }, shouldStop);

  if (pages.length < total) {
    // Running out of time says nothing about the scan itself.
    if (pages.length === ocr.pages.length) await circulars.updateOne(filter, { $set: { ocr } });
    return null;
  }
  return circulars.findOneAndUpdate(
    filter,
    { $set: { positions: scannedPositions(pages), ocr: { version: OCR_VERSION, state: "done", pages: [], attempts: 0 } } },
    { returnDocument: "after" },
  );
}

/** Reads waiting scans until the time is up. Returns how many were finished and how many still wait. */
export async function readScans(run: ScanRun): Promise<{ read: number; remaining: number }> {
  const queue = await pendingScans(run.db, run.adapter.source);
  let read = 0;
  const worker = async () => {
    let reader: ScanReader | null = null;
    try {
      for (let next = queue.shift(); next; next = queue.shift()) {
        if (run.shouldStop()) return;
        try {
          reader ??= await run.createReader();
          const done = await readScan(run, reader, next);
          if (!done) continue;
          read++;
          await run.onDone(done);
        } catch (error) {
          run.onError(error);
          // The engine may be the part that broke, so the next scan gets a new one.
          await reader?.close();
          reader = null;
        }
      }
    } finally {
      await reader?.close();
    }
  };
  await Promise.all(Array.from({ length: Math.min(run.readers, queue.length) }, () => worker().catch(run.onError)));
  return { read, remaining: (await pendingScans(run.db, run.adapter.source)).length };
}
