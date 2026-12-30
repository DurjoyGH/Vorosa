import { availableParallelism } from "node:os";
import { createAdapters } from "@/lib/collectors";
import { closeClient, getDb } from "@/lib/db/client";
import { ensureIndexes } from "@/lib/db/collections";
import { redact } from "@/lib/errors";
import { runCollection } from "@/lib/scheduler/collect";

const BUDGET_MS = 240_000;
const MAX_ROUNDS = 20;
/** Leaves most of the computer free; each reader keeps one core busy. */
const SCAN_READERS = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 2)));

/** Runs bounded rounds until the queue is empty, exactly like repeated cron calls. */
async function main() {
  const db = await getDb();
  await ensureIndexes(db);
  for (const adapter of createAdapters()) {
    for (let round = 1; round <= MAX_ROUNDS; round++) {
      const { errors, ...summary } = await runCollection({ db, adapter, trigger: "cli", budgetMs: BUDGET_MS, scanReaders: SCAN_READERS });
      console.log(`\n${adapter.source}, round ${round}: ${summary.status}`);
      console.table(Object.fromEntries(Object.entries(summary).filter(([, v]) => typeof v === "number")));
      for (const e of errors) console.warn(`  ${e.stage}${e.sourceJobId ? ` ${e.sourceJobId}` : ""}: ${e.message}`);
      if (summary.status === "failed") process.exitCode = 1;
      if (summary.remaining + summary.scansRemaining + summary.guidesRemaining === 0 || summary.status === "failed") break;
    }
  }
}

main()
  .catch((error) => {
    console.error(redact(error));
    process.exitCode = 1;
  })
  .finally(closeClient);
