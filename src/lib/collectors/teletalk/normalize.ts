import { listingFingerprint, sha1 } from "@/lib/jobs/deduplicate";
import { parseSourceDate } from "@/lib/dates";
import { cleanText, safeHttpUrl, toAsciiDigits } from "@/lib/text";
import type { NormalizedListing } from "@/lib/types";
import { TELETALK_ORIGIN, TELETALK_SOURCE } from "./constants";
import { listingItemSchema } from "./schemas";

function parseVacancy(value: string | number | null | undefined, unspecified: boolean): number | null {
  if (unspecified || value === null || value === undefined) return null;
  const digits = /^\s*(\d{1,6})\s*$/.exec(toAsciiDigits(String(value)))?.[1];
  const count = digits ? Number(digits) : 0;
  return count > 0 ? count : null;
}

/** Converts one source record, or returns null when it is not a usable government job. */
export function normalizeListing(raw: unknown): NormalizedListing | null {
  const parsed = listingItemSchema.safeParse(raw);
  if (!parsed.success) return null;
  const r = parsed.data;

  const titleBn = cleanText(r.job_title_bn);
  const title = cleanText(r.job_title) ?? titleBn;
  const organizationBn = cleanText(r.org_name_bn);
  const organization = cleanText(r.org_name) ?? organizationBn;
  if (!title || !organization) return null;

  const fields = {
    title,
    titleBn,
    organization,
    organizationBn,
    organizationShort: cleanText(r.short_name),
    organizationId: r.organization_id ? String(r.organization_id) : null,
    vacancy: parseVacancy(r.vacancy, r.vacancy_not_specific === true),
    location: cleanText(r.job_location),
    publishedAt: parseSourceDate(r.published_date, "start"),
    deadline: parseSourceDate(r.deadline_date, "end"),
    applicationUrl: safeHttpUrl(r.application_site_url),
  };
  const sourceJobId = r.job_primary_id ? String(r.job_primary_id) : listingFingerprint(fields);

  return {
    source: TELETALK_SOURCE,
    sourceJobId,
    ...fields,
    jobDetailsUrl:
      r.job_primary_id && r.organization_id
        ? `${TELETALK_ORIGIN}/jobs/government/${r.organization_id}?jobId=${r.job_primary_id}`
        : `${TELETALK_ORIGIN}/jobs/government`,
    listingHash: sha1(JSON.stringify(fields)),
  };
}
