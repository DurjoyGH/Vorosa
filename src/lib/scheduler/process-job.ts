import type { Db } from "mongodb";
import { storeTextLayer } from "@/lib/application-guide/build-guides";
import type { SourceAdapter } from "@/lib/collectors";
import { collections } from "@/lib/db/collections";
import { evaluateJob, needsReview } from "@/lib/eligibility/evaluate";
import { ocrConfidence } from "@/lib/eligibility/ocr-gate";
import { CLASSIFIER_VERSION } from "@/lib/eligibility/rules";
import { EXTRACTOR_VERSION, extractCircular } from "@/lib/extractors/pdf-extractor";
import { contentFingerprint, sha1 } from "@/lib/jobs/deduplicate";
import { newOcr } from "@/lib/ocr/read-scans";
import { createHash } from "node:crypto";
import type { CircularDoc, EligibilityStatus, JobDetails, JobDoc } from "@/lib/types";

const organizationKey = (job: JobDoc) => job.organizationId ?? job.organization;

/** Finds the circular in the cache or downloads and reads it. */
async function loadCircular(db: Db, adapter: SourceAdapter, job: JobDoc, details: JobDetails, url: string, now: Date): Promise<CircularDoc> {
  const { circulars } = collections(db);
  const used = { $addToSet: { urls: url, organizations: organizationKey(job) } };
  const known = await circulars.findOneAndUpdate({ urls: url, extractorVersion: EXTRACTOR_VERSION }, used, { returnDocument: "after" });
  if (known) return known;

  // The source stores one copy of the same PDF per post. Matching organisation, notice number
  // and exact byte size identifies such a copy without downloading it again.
  const size = await adapter.circularSize(url).catch(() => null);
  const reuseKey = size && details.advertisementNo ? sha1(`${organizationKey(job)}|${details.advertisementNo}|${size}`) : null;
  if (reuseKey) {
    const copy = await circulars.findOneAndUpdate({ source: job.source, reuseKey, extractorVersion: EXTRACTOR_VERSION }, used, { returnDocument: "after" });
    if (copy) return copy;
  }

  const bytes = await adapter.downloadCircular(url);
  const _id = createHash("sha256").update(bytes).digest("hex");
  // The same file under another address: keep what was already read from it.
  const same = await circulars.findOneAndUpdate({ _id, extractorVersion: EXTRACTOR_VERSION }, used, { returnDocument: "after" });
  if (same) return same;

  const length = bytes.length; // PDF.js takes ownership of the buffer.
  const copy = bytes.slice();
  const extracted = await extractCircular(bytes).catch(() => ({ textKind: "unreadable" as const, positions: [] }));
  const needsOcr = extracted.textKind !== "unreadable" && extracted.positions.length === 0;
  // The guide is built later from this text, without another download.
  if (extracted.textKind === "text") await storeTextLayer(db, _id, copy);
  const saved = await circulars.findOneAndUpdate(
    { _id },
    {
      $set: {
        source: job.source, reuseKey, bytes: length, textKind: extracted.textKind, positions: extracted.positions,
        ocr: needsOcr ? newOcr() : null, extractorVersion: EXTRACTOR_VERSION, extractedAt: now,
      },
      // It referred to the old rows; the next step builds it again.
      $unset: { guide: "" },
      ...used,
    },
    { upsert: true, returnDocument: "after" },
  );
  return saved!;
}

/** Reads details and circular for one job, classifies it and stores the result. */
export async function processJob(db: Db, adapter: SourceAdapter, job: JobDoc, now: Date): Promise<EligibilityStatus> {
  const details = await adapter.fetchDetails(job.sourceJobId);
  const circular = details.circularUrl ? await loadCircular(db, adapter, job, details, details.circularUrl, now) : null;
  if (circular && circular.organizations.length > 1) {
    // Posts judged before the second organisation appeared relied on a file that may not be theirs.
    await collections(db).jobs.updateMany(
      { source: job.source, circularUrl: { $in: circular.urls }, eligibilityStatus: { $ne: "needs_review" } },
      { $set: { eligibilityStatus: "needs_review", eligibilityReason: "circular_mismatch", lastUpdatedAt: now } },
    );
  }
  return judgeJob(db, job, details, circular, now);
}

/** Classifies one job from its circular and stores the result. Makes no requests to the source. */
export async function judgeJob(db: Db, job: JobDoc, details: JobDetails, circular: CircularDoc | null, now: Date): Promise<EligibilityStatus> {
  const { jobs } = collections(db);
  const result = circular ? evaluateJob(job, { ...circular, ocrDone: circular.ocr?.state === "done" }) : needsReview("no_circular");
  const ocr = result.position?.ocr;

  const fingerprint = contentFingerprint({ ...job, advertisementNo: details.advertisementNo, serial: result.position?.serial ?? null });
  const original = await jobs.findOne(
    { source: job.source, fingerprint, _id: { $lt: job._id }, status: "active", duplicateOf: null },
    { projection: { sourceJobId: 1 } },
  );
  const fields = {
    ageMin: details.ageMin, ageMax: details.ageMax, advertisementNo: details.advertisementNo, circularUrl: details.circularUrl,
    salaryMin: result.position?.payMin ?? null,
    salaryMax: result.position?.payMax ?? null,
    grade: result.position?.grade ?? null,
    minimumEducation: result.minimumEducation,
    educationRequirements: result.levels,
    additionalRequirements: result.additionalRequirements,
    position: result.position,
    eligibilityStatus: result.status,
    eligibilityReason: result.reason,
    extraction: result.position ? (ocr ? "ocr" : "text") : null,
    ocrConfidence: ocr ? ocrConfidence(ocr) : null,
    duplicateOf: original?.sourceJobId ?? null,
    fingerprint,
  } satisfies Partial<JobDoc>;
  const changed = (Object.keys(fields) as (keyof typeof fields)[]).some((k) => JSON.stringify(fields[k]) !== JSON.stringify(job[k]));

  await jobs.updateOne(
    { _id: job._id },
    {
      $set: {
        ...fields, classifierVersion: CLASSIFIER_VERSION, detailsCheckedAt: now,
        processing: { state: "done", attempts: 0, nextAttemptAt: now, lastError: null },
        ...(changed ? { lastUpdatedAt: now } : {}),
      },
    },
  );
  return result.status;
}
