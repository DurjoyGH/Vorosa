import { connection } from "next/server";
import { guarded, ok } from "@/lib/api/respond";
import { getDb } from "@/lib/db/client";
import { getJobStats } from "@/lib/jobs/queries";

export async function GET() {
  await connection();
  return guarded(async () => ok(await getJobStats(await getDb())));
}
