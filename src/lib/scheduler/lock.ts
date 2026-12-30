import { MongoServerError, type Db } from "mongodb";
import { collections } from "@/lib/db/collections";

export class CollectionLockedError extends Error {
  constructor() {
    super("Another collection run is in progress");
    this.name = "CollectionLockedError";
  }
}

/** Takes the source's lock, or replaces one whose owner died. Returns the release function. */
export async function acquireLock(db: Db, source: string, owner: string, now: Date, ttlMs: number): Promise<() => Promise<void>> {
  const { locks } = collections(db);
  const _id = `collect:${source}`;
  try {
    // With a live lock the filter misses, the upsert tries to insert, and the unique _id rejects it.
    await locks.updateOne({ _id, expiresAt: { $lt: now } }, { $set: { owner, expiresAt: new Date(now.getTime() + ttlMs) } }, { upsert: true });
  } catch (error) {
    if (error instanceof MongoServerError && error.code === 11000) throw new CollectionLockedError();
    throw error;
  }
  return async () => {
    await locks.deleteOne({ _id, owner });
  };
}
