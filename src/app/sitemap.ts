import type { MetadataRoute } from "next";
import { loadJobs } from "@/lib/data";
import { redact } from "@/lib/errors";
import { parseJobQuery } from "@/lib/jobs/query-params";
import { siteUrl } from "@/lib/site";

const MAX_PAGES = 20;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = [{ url: base, changeFrequency: "daily" }, { url: `${base}/jobs`, changeFrequency: "daily" }, ...["about", "faq", "contact", "privacy", "terms"].map((page) => ({ url: `${base}/${page}` }))];
  // Next.js uses thrown values to mark this route dynamic, so only database errors are handled here.
  for (let page = 1; page <= MAX_PAGES; page++) {
    const result = await loadJobs(parseJobQuery({ limit: "50", page: String(page) })).catch((error: unknown) => {
      if (error instanceof Error && error.name === "DatabaseError") {
        console.error("[sitemap]", redact(error));
        return null;
      }
      throw error;
    });
    if (!result) break;
    entries.push(...result.jobs.map((job) => ({ url: `${base}/jobs/${job.id}`, lastModified: job.updatedAt })));
    if (page >= result.totalPages) break;
  }
  return entries;
}
