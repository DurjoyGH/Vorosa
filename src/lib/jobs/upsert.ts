import type { AnyBulkWriteOperation, Db } from "mongodb";
import { collections } from "@/lib/db/collections";
import { isExpired } from "@/lib/dates";
import type { JobDoc, NormalizedListing } from "@/lib/types";
import { contentFingerprint } from "./deduplicate";

const pending = (now: Date): JobDoc["processing"] => ({ state: "pending", attempts: 0, nextAttemptAt: now, lastError: null });

/** Fields of a job whose circular has not been read yet. */
function newJobFields(listing: NormalizedListing, now: Date): Omit<JobDoc, "_id" | keyof NormalizedListing | "status" | "lastSeenAt" | "lastUpdatedAt" | "processing"> {
  return {
    ageMin: null, ageMax: null, advertisementNo: null, circularUrl: null,
    salaryMin: null, salaryMax: null, grade: null,
    minimumEducation: null, educationRequirements: [], additionalRequirements: [], position: null,
    eligibilityStatus: "needs_review", eligibilityReason: "pending", extraction: null, ocrConfidence: null, classifierVersion: 0,
    duplicateOf: null,
    fingerprint: contentFingerprint({ ...listing, advertisementNo: null, serial: null }),
    collectedAt: now, detailsCheckedAt: null,
  };
}

/**
 * Writes listings keyed by {source, sourceJobId}. Unchanged jobs only get a new
 * `lastSeenAt`; changed ones are queued so their circular is checked again.
 */
export async function upsertListings(db: Db, listings: NormalizedListing[], now: Date): Promise<{ inserted: number; updated: number; skipped: number }> {
  if (listings.length === 0) return { inserted: 0, updated: 0, skipped: 0 };
  const { jobs } = collections(db);
  const source = listings[0]!.source;
  const existing = new Map(
    (await jobs
      .find({ source, sourceJobId: { $in: listings.map((l) => l.sourceJobId) } })
      .project<Pick<JobDoc, "sourceJobId" | "listingHash" | "title" | "titleBn" | "vacancy" | "status">>({ sourceJobId: 1, listingHash: 1, title: 1, titleBn: 1, vacancy: 1, status: 1 })
      .toArray()).map((j) => [j.sourceJobId, j]),
  );

  const operations: AnyBulkWriteOperation<JobDoc>[] = [];
  const unchanged: string[] = [];
  let updated = 0;
  for (const listing of listings) {
    const old = existing.get(listing.sourceJobId);
    if (old && old.listingHash === listing.listingHash && old.status !== "withdrawn") {
      unchanged.push(listing.sourceJobId);
      continue;
    }
    if (old) updated++;
    const { source: _source, sourceJobId, ...fields } = listing;
    // The verdict belongs to one specific post. If that post changed, the old verdict no longer counts.
    const samePost = !old || (old.title === listing.title && old.titleBn === listing.titleBn && old.vacancy === listing.vacancy);
    operations.push({
      updateOne: {
        filter: { source, sourceJobId },
        update: {
          $set: {
            ...fields,
            status: isExpired(listing.deadline, now) ? "expired" : "active",
            lastSeenAt: now, lastUpdatedAt: now, processing: pending(now),
            ...(samePost ? {} : { eligibilityStatus: "needs_review" as const, eligibilityReason: "pending" as const }),
          },
          ...(old ? {} : { $setOnInsert: newJobFields(listing, now) }),
        },
        upsert: true,
      },
    });
  }

  const [written] = await Promise.all([
    operations.length ? jobs.bulkWrite(operations, { ordered: false }) : null,
    unchanged.length ? jobs.updateMany({ source, sourceJobId: { $in: unchanged } }, { $set: { lastSeenAt: now } }) : null,
  ]);
  return { inserted: written?.upsertedCount ?? 0, updated, skipped: unchanged.length };
}

/** Queues jobs whose details are a day old, or that an older rule set classified. */
export async function queueRechecks(db: Db, source: string, classifierVersion: number, now: Date): Promise<void> {
  const dayAgo = new Date(now.getTime() - 24 * 3_600_000);
  await collections(db).jobs.updateMany(
    { source, status: "active", "processing.state": "done", $or: [{ detailsCheckedAt: { $lt: dayAgo } }, { classifierVersion: { $lt: classifierVersion } }] },
    { $set: { processing: pending(now) } },
  );
}
