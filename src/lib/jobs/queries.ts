import { ObjectId, type Db, type Filter, type Sort } from "mongodb";
import { guideForJob, type JobGuide } from "@/lib/application-guide/for-job";
import { collections } from "@/lib/db/collections";
import type { AdditionalRequirement, EducationLevel, JobDoc } from "@/lib/types";
import type { JobQuery } from "./query-params";

/** The only job shape that ever leaves the server. */
export interface PublicJob {
  id: string;
  title: string;
  titleBn: string | null;
  organization: string;
  organizationBn: string | null;
  vacancy: number | null;
  minimumEducation: EducationLevel | null;
  additionalRequirements: AdditionalRequirement[];
  ageMin: number | null;
  ageMax: number | null;
  salaryMin: number | null;
  salaryMax: number | null;
  grade: number | null;
  location: string | null;
  publishedAt: string | null;
  deadline: string | null;
  advertisementNo: string | null;
  circularSerial: number | null;
  /** True when the requirement was read from a scanned circular by OCR. */
  scanDerived: boolean;
  /** OCR confidence in the requirement text, 0 to 100. */
  ocrConfidence: number | null;
  circularUrl: string | null;
  applicationUrl: string | null;
  sourceUrl: string | null;
  status: JobDoc["status"];
  collectedAt: string;
  updatedAt: string;
}

function toPublicJob(job: JobDoc): PublicJob {
  return {
    id: job._id.toHexString(),
    title: job.title,
    titleBn: job.titleBn,
    organization: job.organization,
    organizationBn: job.organizationBn,
    vacancy: job.vacancy,
    minimumEducation: job.minimumEducation,
    additionalRequirements: job.additionalRequirements,
    ageMin: job.ageMin,
    ageMax: job.ageMax,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    grade: job.grade,
    location: job.location,
    publishedAt: job.publishedAt?.toISOString() ?? null,
    deadline: job.deadline?.toISOString() ?? null,
    advertisementNo: job.advertisementNo,
    // A serial number read from a scan may be wrong, so it is not shown.
    circularSerial: job.extraction === "ocr" ? null : (job.position?.serial ?? null),
    scanDerived: job.extraction === "ocr",
    ocrConfidence: job.ocrConfidence ?? null,
    circularUrl: job.circularUrl,
    applicationUrl: job.applicationUrl,
    sourceUrl: job.jobDetailsUrl,
    status: job.status,
    collectedAt: job.collectedAt.toISOString(),
    updatedAt: job.lastUpdatedAt.toISOString(),
  };
}

const verified: Filter<JobDoc> = { eligibilityStatus: "eligible", duplicateOf: null };

/** Checks the deadline itself too, so a job disappears on time even between collection runs. */
const open = (now: Date): Filter<JobDoc> => ({ status: "active", $or: [{ deadline: null }, { deadline: { $gte: now } }] });

const DAY_MS = 86_400_000;
const closingWithin = (days: number, now: Date): Filter<JobDoc> => ({ deadline: { $gte: now, $lte: new Date(now.getTime() + days * DAY_MS) } });
const publishedWithin = (days: number, now: Date): Filter<JobDoc> => ({ publishedAt: { $gte: new Date(now.getTime() - days * DAY_MS) } });

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function searchFilter(q: string): Filter<JobDoc>[] {
  return q.normalize("NFC").split(/\s+/).filter(Boolean).slice(0, 8).map((word) => {
    const match = { $regex: escapeRegex(word), $options: "i" };
    return { $or: ["title", "titleBn", "organization", "organizationBn", "organizationShort"].map((field) => ({ [field]: match })) } as Filter<JobDoc>;
  });
}

export interface JobPage {
  jobs: PublicJob[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function listPublicJobs(db: Db, query: JobQuery, now = new Date()): Promise<JobPage> {
  const conditions: Filter<JobDoc>[] = [verified, open(now), ...searchFilter(query.q)];
  if (query.deadline) conditions.push(closingWithin(Number(query.deadline), now));
  if (query.published) conditions.push(publishedWithin(Number(query.published), now));
  if (query.education) conditions.push({ minimumEducation: query.education });
  if (query.location) conditions.push({ location: query.location });
  const filter: Filter<JobDoc> = { $and: conditions };
  const sort: Sort = query.sort === "deadline" ? { deadline: 1, _id: -1 } : { publishedAt: -1, _id: -1 };

  const { jobs } = collections(db);
  const [docs, total] = await Promise.all([
    jobs.find(filter).sort(sort).skip((query.page - 1) * query.limit).limit(query.limit).toArray(),
    jobs.countDocuments(filter),
  ]);
  return { jobs: docs.map(toPublicJob), total, page: query.page, limit: query.limit, totalPages: Math.max(1, Math.ceil(total / query.limit)) };
}

/** Expired jobs stay readable by direct link; unverified ones are never served. */
async function findPublished(db: Db, id: string): Promise<JobDoc | null> {
  return /^[0-9a-f]{24}$/i.test(id) ? collections(db).jobs.findOne({ _id: new ObjectId(id), eligibilityStatus: "eligible" }) : null;
}

export async function getPublicJob(db: Db, id: string): Promise<PublicJob | null> {
  const job = await findPublished(db, id);
  return job && toPublicJob(job);
}

export interface PublicJobWithGuide extends PublicJob {
  /** How to apply, or null when no guide was built for the circular. */
  guide: JobGuide | null;
}

export async function getPublicJobWithGuide(db: Db, id: string): Promise<PublicJobWithGuide | null> {
  const job = await findPublished(db, id);
  if (!job) return null;
  const circular = job.circularUrl ? await collections(db).circulars.findOne({ urls: job.circularUrl, guide: { $exists: true } }, { projection: { guide: 1 } }) : null;
  const post = { applicationUrl: job.applicationUrl, deadline: job.deadline, grade: job.grade, serial: job.position?.serial ?? null };
  return { ...toPublicJob(job), guide: circular?.guide ? guideForJob(circular.guide, post) : null };
}

const EXAMPLE_CANDIDATES = 30;

/** An open post whose guide is verified in every part, to show visitors what a guide looks like. */
export async function getExampleGuide(db: Db, now = new Date()): Promise<PublicJobWithGuide | null> {
  const { jobs, circulars } = collections(db);
  // The latest deadline first, so that the example stays the same for as long as possible.
  const posts = await jobs.find({ $and: [verified, open(now), { circularUrl: { $ne: null } }] }).sort({ deadline: -1, _id: -1 }).limit(EXAMPLE_CANDIDATES).toArray();
  const urls = [...new Set(posts.map((p) => p.circularUrl!))];
  const ready = new Set((await circulars.find({ urls: { $in: urls }, "guide.state": "verified" }, { projection: { urls: 1 } }).toArray()).flatMap((c) => c.urls));
  for (const post of posts) {
    if (!ready.has(post.circularUrl!)) continue;
    const job = await getPublicJobWithGuide(db, post._id.toHexString());
    if (job?.guide?.state === "verified") return job;
  }
  return null;
}

/** Locations the source really supplied; empty means the filter is not offered. */
export async function listLocations(db: Db, now = new Date()): Promise<string[]> {
  const values = await collections(db).jobs.distinct("location", { $and: [verified, open(now), { location: { $ne: null } }] });
  return values.filter((v): v is string => typeof v === "string").sort();
}

export interface JobStats {
  /** Every verified eligible job ever collected, including expired ones. */
  totalEligible: number;
  openEligible: number;
  openVacancies: number;
  recentlyAdded: number;
  /** Open jobs whose application period has already begun. */
  applyingNow: number;
  publishedThisWeek: number;
  closingThisWeek: number;
  /** Open jobs by the lowest education they ask for. */
  byEducation: Record<"hsc" | "ssc" | "class8", number>;
  /** Open jobs whose circular could not be verified automatically. */
  underReview: number;
  lastCollectedAt: string | null;
}

export async function getJobStats(db: Db, now = new Date()): Promise<JobStats> {
  const { jobs, logs } = collections(db);
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const openVerified: Filter<JobDoc> = { $and: [verified, open(now)] };
  const asking = (level: EducationLevel) => jobs.countDocuments({ $and: [openVerified, { minimumEducation: level }] });
  const [totalEligible, openEligible, recentlyAdded, applyingNow, publishedThisWeek, closingThisWeek, hsc, ssc, class8, underReview, vacancies, lastRun] = await Promise.all([
    jobs.countDocuments(verified),
    jobs.countDocuments(openVerified),
    jobs.countDocuments({ $and: [openVerified, { collectedAt: { $gte: weekAgo } }] }),
    jobs.countDocuments({ $and: [openVerified, { $or: [{ publishedAt: null }, { publishedAt: { $lte: now } }] }] }),
    jobs.countDocuments({ $and: [openVerified, publishedWithin(7, now)] }),
    jobs.countDocuments({ $and: [openVerified, closingWithin(7, now)] }),
    asking("hsc"),
    asking("ssc"),
    asking("class8"),
    jobs.countDocuments({ $and: [{ eligibilityStatus: "needs_review" }, open(now)] }),
    jobs.aggregate<{ sum: number }>([{ $match: openVerified }, { $group: { _id: null, sum: { $sum: "$vacancy" } } }]).toArray(),
    logs.find({ status: { $in: ["success", "partial"] } }).sort({ startedAt: -1 }).limit(1).next(),
  ]);
  return {
    totalEligible, openEligible, recentlyAdded, applyingNow, publishedThisWeek, closingThisWeek, underReview,
    byEducation: { hsc, ssc, class8 },
    openVacancies: vacancies[0]?.sum ?? 0,
    lastCollectedAt: lastRun?.completedAt?.toISOString() ?? null,
  };
}
