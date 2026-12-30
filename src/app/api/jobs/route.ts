import type { NextRequest } from "next/server";
import { fail, guarded, ok } from "@/lib/api/respond";
import { getDb } from "@/lib/db/client";
import { listPublicJobs } from "@/lib/jobs/queries";
import { jobQuerySchema } from "@/lib/jobs/query-params";

export async function GET(request: NextRequest) {
  const query = jobQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) {
    return fail(400, "bad_request", "Invalid query parameters", query.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })));
  }
  return guarded(async () => {
    const { jobs, ...meta } = await listPublicJobs(await getDb(), query.data);
    return ok(jobs, meta);
  });
}
