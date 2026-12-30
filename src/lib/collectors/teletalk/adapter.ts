import type { SourceAdapter } from "@/lib/collectors";
import { HttpError } from "@/lib/http";
import type { NormalizedListing } from "@/lib/types";
import { TELETALK_SOURCE } from "./constants";
import { parseDetails } from "./details";
import { createTeletalkClient, type TeletalkClientOptions } from "./fetch";
import { normalizeListing } from "./normalize";
import { searchResponseSchema } from "./schemas";

/** The API ignores any page size the caller asks for and always returns 20. */
const PAGE_SIZE = 20;
const MAX_PAGES = 200;

/**
 * Reads the public JSON endpoints that the Alljobs website itself uses for
 * anonymous visitors. They are not officially documented and may change.
 */
export function createTeletalkAdapter(options: TeletalkClientOptions = {}): SourceAdapter {
  const client = createTeletalkClient(options);

  const fetchPage = async (page: number) => {
    const parsed = searchResponseSchema.safeParse(await client.json(`published-jobs/search?page=${page}`));
    if (!parsed.success) throw new HttpError("Unexpected response shape from published-jobs/search", { retryable: false });
    return parsed.data;
  };

  return {
    source: TELETALK_SOURCE,

    async fetchListings() {
      const first = await fetchPage(1);
      const pages = Math.min(Math.ceil(first.count / PAGE_SIZE), MAX_PAGES);
      const records = [...first.govtJobs];
      for (let page = 2; page <= pages; page++) records.push(...(await fetchPage(page)).govtJobs);

      // New posts shift the pages while they are read, so the same job can appear twice.
      const unique = new Map<string, NormalizedListing>();
      let invalid = 0;
      for (const record of records) {
        const listing = normalizeListing(record);
        if (listing) unique.set(listing.sourceJobId, listing);
        else invalid++;
      }
      return {
        listings: [...unique.values()],
        fetched: records.length,
        invalid,
        complete: first.count > 0 && unique.size >= first.count,
      };
    },

    async fetchDetails(sourceJobId) {
      if (!/^\d+$/.test(sourceJobId)) return { ageMin: null, ageMax: null, advertisementNo: null, circularUrl: null };
      const body = await client.json(`govt-jobs/public-details?id=${sourceJobId}`, { timeoutMs: 15_000, retries: 1 });
      try {
        return parseDetails(body);
      } catch {
        throw new HttpError("Unexpected response shape from govt-jobs/public-details", { retryable: false });
      }
    },

    circularSize: (url) => client.size(url),
    downloadCircular: (url) => client.file(url),
  };
}
