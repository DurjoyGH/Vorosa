import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { getExampleGuide, getJobStats, getPublicJobWithGuide, listLocations, listPublicJobs } from "@/lib/jobs/queries";
import type { JobQuery } from "@/lib/jobs/query-params";

/** Page data. `connection()` keeps these reads at request time, so an expired job is never baked into a build. */
export async function loadJobs(query: JobQuery) {
  await connection();
  return listPublicJobs(await getDb(), query);
}

export const loadStats = cache(async () => {
  await connection();
  return getJobStats(await getDb());
});

export async function loadExampleGuide() {
  await connection();
  return getExampleGuide(await getDb());
}

export const loadLocations = cache(async () => {
  await connection();
  return listLocations(await getDb());
});

/** Shared by the page and its metadata within one request. */
export const loadJob = cache(async (id: string) => {
  await connection();
  return getPublicJobWithGuide(await getDb(), id);
});
