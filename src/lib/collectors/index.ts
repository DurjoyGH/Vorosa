import type { JobDetails, NormalizedListing } from "@/lib/types";
import { createTeletalkAdapter } from "./teletalk/adapter";

export interface ListingBatch {
  listings: NormalizedListing[];
  /** Records received, including invalid ones. */
  fetched: number;
  invalid: number;
  /** True when every record the source reports was received; only then may missing jobs be withdrawn. */
  complete: boolean;
}

/** Everything the scheduler needs from a source. A new government source implements only this. */
export interface SourceAdapter {
  readonly source: string;
  fetchListings(): Promise<ListingBatch>;
  fetchDetails(sourceJobId: string): Promise<JobDetails>;
  /** Size in bytes without downloading, or null when unknown. */
  circularSize(url: string): Promise<number | null>;
  downloadCircular(url: string): Promise<Uint8Array>;
}

export const createAdapters = (): SourceAdapter[] => [createTeletalkAdapter()];
