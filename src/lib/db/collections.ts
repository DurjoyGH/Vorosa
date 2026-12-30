import type { Db } from "mongodb";
import type { ContactLimitDoc, ContactMessageDoc } from "@/lib/contact/store";
import type { CircularDoc, CircularTextDoc, CollectionLogDoc, JobDoc } from "@/lib/types";

export interface LockDoc {
  _id: string;
  owner: string;
  expiresAt: Date;
}

export const collections = (db: Db) => ({
  jobs: db.collection<JobDoc>("jobs"),
  circulars: db.collection<CircularDoc>("circulars"),
  texts: db.collection<CircularTextDoc>("circular_texts"),
  logs: db.collection<CollectionLogDoc>("collection_logs"),
  locks: db.collection<LockDoc>("locks"),
  messages: db.collection<ContactMessageDoc>("contact_messages"),
  limits: db.collection<ContactLimitDoc>("contact_limits"),
});

const LOG_RETENTION_SECONDS = 180 * 24 * 60 * 60;
/** The privacy policy promises this period; change both together. */
const MESSAGE_RETENTION_SECONDS = 365 * 24 * 60 * 60;

/** Safe to call on every run: existing indexes are left alone. */
export async function ensureIndexes(db: Db): Promise<void> {
  const { jobs, circulars, logs, messages, limits } = collections(db);
  await Promise.all([
    jobs.createIndexes([
      { key: { source: 1, sourceJobId: 1 }, name: "source_job_unique", unique: true },
      { key: { eligibilityStatus: 1, status: 1, publishedAt: -1, _id: -1 }, name: "public_latest" },
      { key: { eligibilityStatus: 1, status: 1, deadline: 1, _id: -1 }, name: "public_deadline" },
      { key: { source: 1, "processing.state": 1, "processing.nextAttemptAt": 1 }, name: "processing_queue" },
      { key: { source: 1, fingerprint: 1 }, name: "content_fingerprint" },
    ]),
    circulars.createIndexes([
      { key: { urls: 1 }, name: "urls" },
      { key: { source: 1, reuseKey: 1 }, name: "reuse_key" },
    ]),
    logs.createIndexes([{ key: { startedAt: -1 }, name: "started_ttl", expireAfterSeconds: LOG_RETENTION_SECONDS }]),
    messages.createIndexes([{ key: { createdAt: -1 }, name: "created_ttl", expireAfterSeconds: MESSAGE_RETENTION_SECONDS }]),
    limits.createIndexes([{ key: { expiresAt: 1 }, name: "expires_ttl", expireAfterSeconds: 0 }]),
  ]);
}
