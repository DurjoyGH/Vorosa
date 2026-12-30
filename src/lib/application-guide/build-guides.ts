import { createHash } from "node:crypto";
import type { Db } from "mongodb";
import type { SourceAdapter } from "@/lib/collectors";
import { collections } from "@/lib/db/collections";
import type { CircularDoc, CircularTextDoc } from "@/lib/types";
import { buildGuide, GUIDE_VERSION } from "./extract-guide";
import { type InstructionReader, nextReading } from "./read-circular";
import { readPdfText } from "./text-layer";

/** Raise this when page reading changes: circulars are then read again. */
const TEXT_VERSION = 1;
const MAX_ATTEMPTS = 3;

export interface GuideRun {
  db: Db;
  adapter: SourceAdapter;
  createReader: () => Promise<InstructionReader>;
  /** Circulars read at the same time, each by its own engine. */
  readers: number;
  shouldStop: () => boolean;
  now: Date;
  onError: (error: unknown) => void;
}

/** Circulars of published, open posts that have no guide by the current rules. */
async function pendingGuides(db: Db, source: string): Promise<CircularDoc[]> {
  const { jobs, circulars } = collections(db);
  const urls = await jobs.distinct("circularUrl", { source, status: "active", eligibilityStatus: "eligible", circularUrl: { $ne: null } });
  return circulars.find({ source, urls: { $in: urls.filter((u) => u !== null) }, "guide.version": { $ne: GUIDE_VERSION } }).sort({ bytes: 1 }).toArray();
}

const newText = (_id: string, method: CircularTextDoc["method"]): CircularTextDoc => ({ _id, version: TEXT_VERSION, method, state: "pending", pages: [], pageCount: null, attempts: 0 });

/** Keeps the text layer of a file that is already at hand. */
export async function storeTextLayer(db: Db, id: string, bytes: Uint8Array): Promise<void> {
  const pages = await readPdfText(bytes);
  await collections(db).texts.replaceOne({ _id: id }, { ...newText(id, "text"), state: "done", pages, pageCount: pages.length }, { upsert: true });
}

/** Reads the circular's pages as far as time allows, storing each one. Returns null when interrupted. */
async function readPages(run: GuideRun, circular: CircularDoc, reader: () => Promise<InstructionReader>): Promise<CircularTextDoc | null> {
  const { texts } = collections(run.db);
  const stored = await texts.findOne({ _id: circular._id, version: TEXT_VERSION });
  if (stored && stored.state !== "pending") return stored;
  const text = stored ?? newText(circular._id, circular.textKind === "text" ? "text" : "ocr");
  const save = async (change: Partial<CircularTextDoc>) => {
    Object.assign(text, change);
    await texts.replaceOne({ _id: text._id }, text, { upsert: true });
  };
  const before = text.attempts;
  // Counted before the work, so that a file which crashes the process is not tried for ever.
  await save({ attempts: before + 1, state: before + 1 >= MAX_ATTEMPTS ? "failed" : "pending" });

  const bytes = await run.adapter.downloadCircular(circular.urls[0]!);
  if (createHash("sha256").update(bytes).digest("hex") !== circular._id) throw new Error("The circular changed at the source");
  if (text.method === "text") {
    const pages = await readPdfText(bytes);
    await save({ pages, pageCount: pages.length, state: "done", attempts: 0 });
    return text;
  }
  const finished = await (await reader()).open(bytes, async (scan) => {
    let progress = false;
    for (let next = nextReading(text.pages, scan.pageCount, circular.positions); next; next = nextReading(text.pages, scan.pageCount, circular.positions)) {
      if (run.shouldStop()) {
        // Running out of time says nothing about the file itself.
        if (!progress) await save({ attempts: before, state: "pending" });
        return false;
      }
      const lines = await scan.read(next.page, next.reading);
      const pages = next.reading === 0 ? [...text.pages, { page: next.page, readings: [lines] }] : text.pages.map((p) => (p.page === next.page ? { ...p, readings: [...p.readings, lines] } : p));
      await save({ pages, pageCount: scan.pageCount, state: "pending", attempts: 0 });
      progress = true;
    }
    return true;
  });
  if (!finished) return null;
  await save({ state: "done", attempts: 0 });
  return text;
}

/** Builds waiting guides until the time is up. Page text is kept, so newer rules need no new download. */
export async function buildGuides(run: GuideRun): Promise<{ built: number; remaining: number }> {
  const { db, adapter, now } = run;
  const { circulars, texts } = collections(db);
  const queue = await pendingGuides(db, adapter.source);
  let built = 0;

  const store = async (circular: CircularDoc, text: CircularTextDoc) => {
    await circulars.updateOne({ _id: circular._id }, { $set: { guide: buildGuide(text.pages, text.method, circular.positions, now) } });
    built++;
  };
  const worker = async () => {
    let reader: InstructionReader | null = null;
    try {
      for (let next = queue.shift(); next; next = queue.shift()) {
        if (run.shouldStop()) return;
        try {
          const text = await readPages(run, next, async () => (reader ??= await run.createReader()));
          if (text) await store(next, text);
        } catch (error) {
          run.onError(error);
          // The engine may be the part that broke, so the next circular gets a new one.
          await (reader as InstructionReader | null)?.close();
          reader = null;
          const failed = await texts.findOne({ _id: next._id, version: TEXT_VERSION, state: "failed" });
          if (failed) await store(next, failed);
        }
      }
    } finally {
      await (reader as InstructionReader | null)?.close();
    }
  };
  await Promise.all(Array.from({ length: Math.min(run.readers, queue.length) }, () => worker().catch(run.onError)));
  return { built, remaining: (await pendingGuides(db, adapter.source)).length };
}
