import type { Db } from "mongodb";
import { collections } from "@/lib/db/collections";

/**
 * Recomputes active/expired from the stored deadline. Records are never
 * deleted, jobs without a deadline never expire, and an extended deadline
 * brings a job back.
 */
export async function refreshExpiry(db: Db, source: string, now: Date): Promise<number> {
  const { jobs } = collections(db);
  const [expired] = await Promise.all([
    jobs.updateMany({ source, status: "active", deadline: { $ne: null, $lt: now } }, { $set: { status: "expired" } }),
    jobs.updateMany({ source, status: "expired", $or: [{ deadline: null }, { deadline: { $gte: now } }] }, { $set: { status: "active" } }),
  ]);
  return expired.modifiedCount;
}

/** Marks active jobs missing from a complete listing. The caller must be sure the listing was complete. */
export async function withdrawMissing(db: Db, source: string, runStartedAt: Date): Promise<number> {
  const result = await collections(db).jobs.updateMany(
    { source, status: "active", lastSeenAt: { $lt: runStartedAt } },
    { $set: { status: "withdrawn", lastUpdatedAt: runStartedAt } },
  );
  return result.modifiedCount;
}
