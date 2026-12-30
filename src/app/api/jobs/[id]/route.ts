import { fail, guarded, ok } from "@/lib/api/respond";
import { getDb } from "@/lib/db/client";
import { getPublicJobWithGuide } from "@/lib/jobs/queries";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f]{24}$/i.test(id)) return fail(400, "bad_request", "Invalid job id");
  return guarded(async () => {
    const job = await getPublicJobWithGuide(await getDb(), id);
    return job ? ok(job) : fail(404, "not_found", "Job not found");
  });
}
