import { isAuthorized } from "@/lib/api/auth";
import { fail, guarded, ok } from "@/lib/api/respond";
import { createAdapters } from "@/lib/collectors";
import { getDb } from "@/lib/db/client";
import { ensureIndexes } from "@/lib/db/collections";
import { runCollection, type CollectionSummary } from "@/lib/scheduler/collect";
import { CollectionLockedError } from "@/lib/scheduler/lock";

export const maxDuration = 300;
/** Leaves room for the slowest possible job to finish after the budget ends. */
const BUDGET_MS = 170_000;

async function collect(request: Request): Promise<Response> {
  if (!process.env.CRON_SECRET) return fail(503, "unavailable", "CRON_SECRET is not configured");
  if (!isAuthorized(request)) return fail(401, "unauthorized", "Missing or invalid authorization token");
  return guarded(async () => {
    const db = await getDb();
    await ensureIndexes(db);
    const runs: CollectionSummary[] = [];
    try {
      const adapters = createAdapters();
      for (const adapter of adapters) {
        runs.push(await runCollection({ db, adapter, trigger: "cron", budgetMs: BUDGET_MS / adapters.length }));
      }
    } catch (error) {
      if (error instanceof CollectionLockedError) return fail(409, "conflict", error.message);
      throw error;
    }
    const failed = runs.every((r) => r.status === "failed");
    // `remaining` tells the caller to call again: the next request resumes the queue of jobs, scans and guides.
    return ok(runs, { remaining: runs.reduce((sum, r) => sum + r.remaining + r.scansRemaining + r.guidesRemaining, 0) }, { cache: false, status: failed ? 502 : 200 });
  });
}

export const POST = collect;
/** Vercel Cron can only send GET requests; it carries the same bearer token. */
export const GET = collect;
