import { cleanText } from "@/lib/text";
import type { JobDetails } from "@/lib/types";
import { TELETALK_ORIGIN } from "./constants";
import { detailsResponseSchema } from "./schemas";

const validAge = (n: number | null | undefined) => (n && Number.isInteger(n) && n >= 14 && n <= 100 ? n : null);

/** Circulars live under /media; only plain upload paths are accepted. */
function circularUrl(path: string | null): string | null {
  if (!path || path.includes("..") || !/^public\/uploads\/[\w./-]+\.pdf$/i.test(path)) return null;
  return `${TELETALK_ORIGIN}/media/${path}`;
}

export function parseDetails(body: unknown): JobDetails {
  const { details } = detailsResponseSchema.parse(body);
  return {
    ageMin: validAge(details.min_age),
    ageMax: validAge(details.max_age),
    advertisementNo: cleanText(details.advertisement_no),
    circularUrl: circularUrl(cleanText(details.advertisement_file)),
  };
}
