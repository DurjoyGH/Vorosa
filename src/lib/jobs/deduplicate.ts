import { createHash } from "node:crypto";

export const sha1 = (text: string) => createHash("sha1").update(text).digest("hex");

const canonical = (s: string | null | undefined) => (s ?? "").normalize("NFC").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

/** Replacement id for a source record without a stable id. */
export function listingFingerprint(job: {
  organizationId: string | null;
  organization: string;
  title: string;
  titleBn: string | null;
  publishedAt: Date | null;
  applicationUrl: string | null;
}): string {
  const parts = [job.organizationId ?? canonical(job.organization), canonical(job.title), canonical(job.titleBn),
    job.publishedAt?.toISOString() ?? "", job.applicationUrl ?? ""];
  return `fp:${sha1(parts.join("|"))}`;
}

/**
 * Identifies the same vacancy posted again under a new id. Every part must
 * agree, so two real posts that merely share a title are kept apart.
 */
export function contentFingerprint(job: {
  source: string;
  organizationId: string | null;
  organization: string;
  title: string;
  titleBn: string | null;
  vacancy: number | null;
  deadline: Date | null;
  advertisementNo: string | null;
  serial: number | null;
}): string {
  return sha1(
    [job.source, job.organizationId ?? canonical(job.organization), canonical(job.title), canonical(job.titleBn), job.vacancy ?? "",
      job.deadline?.toISOString() ?? "", canonical(job.advertisementNo), job.serial ?? ""].join("|"),
  );
}
