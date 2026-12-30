import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { buildGuides } from "@/lib/application-guide/build-guides";
import { createInstructionReader, type InstructionReader } from "@/lib/application-guide/read-circular";
import type { SourceAdapter } from "@/lib/collectors";
import { collections } from "@/lib/db/collections";
import { CLASSIFIER_VERSION } from "@/lib/eligibility/rules";
import { redact } from "@/lib/errors";
import { refreshExpiry, withdrawMissing } from "@/lib/jobs/expire";
import { queueRechecks, upsertListings } from "@/lib/jobs/upsert";
import { readScans, type ScanReader } from "@/lib/ocr/read-scans";
import { createScanReader } from "@/lib/ocr/scan-reader";
import type { CollectionLogDoc, EligibilityStatus, JobDoc } from "@/lib/types";
import { acquireLock } from "./lock";
import { judgeJob, processJob } from "./process-job";

const CONCURRENCY = 3;
const MAX_LOGGED_ERRORS = 25;
/** Time a job already started may still need after the budget ends. */
const LOCK_GRACE_MS = 150_000;

export type CollectionSummary = Omit<CollectionLogDoc, "_id"> & { durationMs: number };

export interface CollectionOptions {
  db: Db;
  adapter: SourceAdapter;
  trigger: CollectionLogDoc["trigger"];
  /** No new job is started after this long; the rest stays queued for the next run. */
  budgetMs: number;
  now?: () => Date;
  /** Replaced in tests; the default runs OCR on this machine. */
  createScanReader?: () => Promise<ScanReader>;
  createInstructionReader?: () => Promise<InstructionReader>;
  /** Scans read at the same time. Each needs a CPU core and about 400 MB. */
  scanReaders?: number;
}

/** Posts of one organisation usually share a circular, so each group is read by a single worker. */
function groupByOrganization(jobs: JobDoc[]): JobDoc[][] {
  const groups = new Map<string, JobDoc[]>();
  for (const job of jobs) {
    const key = job.organizationId ?? job.organization;
    const group = groups.get(key);
    if (group) group.push(job);
    else groups.set(key, [job]);
  }
  return [...groups.values()];
}

/** Runs one bounded, resumable collection. Throws only when another run holds the lock or the database fails. */
export async function runCollection(options: CollectionOptions): Promise<CollectionSummary> {
  const { db, adapter, trigger, budgetMs, now = () => new Date() } = options;
  const { jobs, logs } = collections(db);
  const { source } = adapter;
  const startedAt = now();
  const clockStart = Date.now();
  const release = await acquireLock(db, source, randomUUID(), startedAt, budgetMs + LOCK_GRACE_MS);

  const log: Omit<CollectionLogDoc, "_id"> = {
    source, trigger, startedAt, completedAt: null,
    totalFetched: 0, totalInserted: 0, totalUpdated: 0, totalSkipped: 0, totalInvalid: 0, totalProcessed: 0,
    totalEligible: 0, totalRejected: 0, totalNeedsReview: 0, totalFailed: 0, totalExpired: 0, scansRead: 0, scansRemaining: 0, guidesBuilt: 0, guidesRemaining: 0, remaining: 0,
    status: "running", errors: [],
  };
  const addError = (stage: string, error: unknown, sourceJobId?: string) => {
    if (log.errors.length < MAX_LOGGED_ERRORS) log.errors.push({ stage, message: redact(error), ...(sourceJobId ? { sourceJobId } : {}) });
  };

  // One verdict per job: a post judged again after its scan was read must not be counted twice.
  const verdicts = new Map<string, EligibilityStatus>();
  const outOfTime = () => Date.now() - clockStart >= budgetMs;

  try {
    const { insertedId } = await logs.insertOne({ ...log });
    let listingsFailed = false;
    try {
      const batch = await adapter.fetchListings();
      const written = await upsertListings(db, batch.listings, startedAt);
      Object.assign(log, {
        totalFetched: batch.fetched, totalInvalid: batch.invalid,
        totalInserted: written.inserted, totalUpdated: written.updated, totalSkipped: written.skipped,
      });
      if (batch.complete) await withdrawMissing(db, source, startedAt);
    } catch (error) {
      listingsFailed = true;
      addError("listings", error);
    }

    // These steps need only stored data, so they run even when the source is down.
    log.totalExpired = await refreshExpiry(db, source, startedAt);

    if (!listingsFailed) {
      await queueRechecks(db, source, CLASSIFIER_VERSION, startedAt);
      const queue = { source, status: "active" as const, "processing.state": "pending" as const, "processing.nextAttemptAt": { $lte: startedAt } };
      const groups = groupByOrganization(await jobs.find(queue).sort({ deadline: 1 }).toArray());

      const worker = async () => {
        for (let group = groups.shift(); group; group = groups.shift()) {
          for (const job of group) {
            if (outOfTime()) return;
            try {
              verdicts.set(job.sourceJobId, await processJob(db, adapter, job, startedAt));
            } catch (error) {
              log.totalFailed++;
              addError("job", error, job.sourceJobId);
              const attempts = job.processing.attempts + 1;
              const delay = Math.min(5 * 60_000 * 2 ** (attempts - 1), 6 * 3_600_000);
              await jobs.updateOne(
                { _id: job._id },
                { $set: { processing: { state: "pending", attempts, nextAttemptAt: new Date(startedAt.getTime() + delay), lastError: redact(error) } } },
              );
            }
          }
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, worker));
      log.remaining = await jobs.countDocuments(queue);

      const scans = await readScans({
        db, adapter, shouldStop: outOfTime, readers: options.scanReaders ?? 1,
        createReader: options.createScanReader ?? createScanReader,
        onError: (error) => addError("scan", error),
        onDone: async (circular) => {
          const waiting = jobs.find({ source, status: "active", circularUrl: { $in: circular.urls }, "processing.state": "done" }).sort({ _id: 1 });
          for await (const job of waiting) verdicts.set(job.sourceJobId, await judgeJob(db, job, job, circular, startedAt));
        },
      });
      log.scansRead = scans.read;
      log.scansRemaining = scans.remaining;

      // Last, because which posts are published is only known now.
      const guides = await buildGuides({
        db, adapter, shouldStop: outOfTime, now: startedAt, readers: options.scanReaders ?? 1,
        createReader: options.createInstructionReader ?? createInstructionReader,
        onError: (error) => addError("guide", error),
      });
      log.guidesBuilt = guides.built;
      log.guidesRemaining = guides.remaining;
    }

    const count = (status: EligibilityStatus) => [...verdicts.values()].filter((v) => v === status).length;
    log.totalProcessed = verdicts.size;
    log.totalEligible = count("eligible");
    log.totalRejected = count("not_eligible");
    log.totalNeedsReview = count("needs_review");
    log.status = listingsFailed ? "failed" : log.remaining + log.scansRemaining + log.guidesRemaining > 0 || log.totalFailed > 0 ? "partial" : "success";
    log.completedAt = now();
    await logs.updateOne({ _id: insertedId }, { $set: log });
    return { ...log, durationMs: Date.now() - clockStart };
  } finally {
    await release();
  }
}
