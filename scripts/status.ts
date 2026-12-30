import { closeClient, getDb } from "@/lib/db/client";
import { collections } from "@/lib/db/collections";
import { redact } from "@/lib/errors";

/** Prints recent runs, why jobs are where they are, and which jobs keep failing. */
async function main() {
  const { jobs, logs, circulars, locks } = collections(await getDb());
  const [runs, verdicts, failing, texts, held, guides] = await Promise.all([
    logs.find().sort({ startedAt: -1 }).limit(8).toArray(),
    jobs.aggregate<{ _id: { status: string; eligibility: string; reason: string }; n: number }>([
      { $group: { _id: { status: "$status", eligibility: "$eligibilityStatus", reason: "$eligibilityReason" }, n: { $sum: 1 } } }, { $sort: { n: -1 } },
    ]).toArray(),
    jobs.find({ "processing.state": "pending", "processing.attempts": { $gt: 0 } }).limit(20).toArray(),
    circulars.aggregate<{ _id: { kind: string; ocr?: string }; n: number }>([{ $group: { _id: { kind: "$textKind", ocr: "$ocr.state" }, n: { $sum: 1 } } }]).toArray(),
    locks.find().toArray(),
    circulars.aggregate<{ _id: { method: string; state: string }; n: number }>([{ $match: { guide: { $exists: true } } }, { $group: { _id: { method: "$guide.method", state: "$guide.state" }, n: { $sum: 1 } } }]).toArray(),
  ]);
  console.log("Recent runs");
  console.table(runs.map((r) => ({ started: r.startedAt.toISOString(), trigger: r.trigger, status: r.status, fetched: r.totalFetched, new: r.totalInserted,
    processed: r.totalProcessed, failed: r.totalFailed, remaining: r.remaining, scans: r.scansRead ?? 0, scansLeft: r.scansRemaining ?? 0, guides: r.guidesBuilt ?? 0, guidesLeft: r.guidesRemaining ?? 0, errors: r.errors.length })));
  for (const e of runs[0]?.errors ?? []) console.log(`  last run, ${e.stage} ${e.sourceJobId ?? ""}: ${e.message}`);
  console.log("Jobs");
  console.table(verdicts.map((v) => ({ ...v._id, jobs: v.n })));
  console.log("Circular files");
  console.table(texts.map((t) => ({ kind: t._id.kind, ocr: t._id.ocr ?? "-", files: t.n })));
  console.log("Application guides");
  console.table(guides.map((g) => ({ ...g._id, circulars: g.n })));
  if (failing.length) console.table(failing.map((j) => ({ id: j.sourceJobId, attempts: j.processing.attempts, next: j.processing.nextAttemptAt.toISOString(), error: j.processing.lastError })));
  for (const l of held) console.log(`Lock ${l._id} held until ${l.expiresAt.toISOString()}`);
}

main()
  .catch((error) => {
    console.error(redact(error));
    process.exitCode = 1;
  })
  .finally(closeClient);
