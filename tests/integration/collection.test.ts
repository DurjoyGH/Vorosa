import { readFile } from "node:fs/promises";
import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { SourceAdapter } from "@/lib/collectors";
import { normalizeListing } from "@/lib/collectors/teletalk/normalize";
import { collections, ensureIndexes } from "@/lib/db/collections";
import { HttpError } from "@/lib/http";
import { parseJobQuery } from "@/lib/jobs/query-params";
import { getJobStats, getPublicJob, listPublicJobs } from "@/lib/jobs/queries";
import { runCollection } from "@/lib/scheduler/collect";
import type { NormalizedListing } from "@/lib/types";

let server: MongoMemoryServer, client: MongoClient, db: Db, pdf: Uint8Array;
const NOW = new Date("2026-12-29T06:00:00Z");
const later = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);

const listing = (id: number, title: string, titleBn: string, vacancy: string, extra: object = {}): NormalizedListing =>
  normalizeListing({
    job_primary_id: id, job_id: `GJOB${id}`, job_title: title, job_title_bn: titleBn, vacancy, organization_id: 9,
    org_name: "Directorate of Madrasha Education(DME)", org_name_bn: null, short_name: "DME",
    application_site_url: "https://dme.teletalk.com.bd/", published_date: "2026-12-10T04:00:00.000Z",
    deadline_date: "2027-01-10T11:00:00.000Z", ...extra,
  })!;

const officer = () => listing(1, "Administrative Officer", "প্রশাসনিক কর্মকর্তা", "01");
const driver = (extra = {}) => listing(2, "Driver", "গাড়ী চালক", "01", extra);
const support = () => listing(3, "Office Support Staff", "অফিস সহায়ক", "02");

function fakeAdapter(listings: NormalizedListing[], overrides: Partial<SourceAdapter> = {}) {
  return {
    source: "teletalk",
    fetchListings: vi.fn(async () => ({ listings, fetched: listings.length, invalid: 0, complete: true })),
    fetchDetails: vi.fn(async (id: string) => ({
      ageMin: 18, ageMax: 32, advertisementNo: "57.25", circularUrl: `https://alljobs.teletalk.com.bd/media/${id}.pdf`,
    })),
    circularSize: vi.fn(async () => pdf.length as number | null),
    downloadCircular: vi.fn(async () => pdf.slice()),
    ...overrides,
  } satisfies SourceAdapter;
}
const run = (adapter: SourceAdapter, now = NOW, budgetMs = 60_000) => runCollection({ db, adapter, trigger: "cli", now: () => now, budgetMs });
const query = (params: Record<string, string> = {}) => parseJobQuery(params);

beforeAll(async () => {
  [server, pdf] = await Promise.all([MongoMemoryServer.create(), readFile("tests/fixtures/circular-dme.pdf").then((b) => new Uint8Array(b))]);
  client = await new MongoClient(server.getUri()).connect();
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});
beforeEach(async () => {
  db = client.db("yourgoal_test");
  await db.dropDatabase();
  await ensureIndexes(db);
});

describe("runCollection", () => {
  it("stores jobs, classifies each post and logs the run", async () => {
    const adapter = fakeAdapter([officer(), driver(), support()]);
    const summary = await run(adapter);
    expect(summary).toMatchObject({
      status: "success", totalFetched: 3, totalInserted: 3, totalUpdated: 0, totalEligible: 2, totalRejected: 1, totalNeedsReview: 0, remaining: 0,
    });
    const jobs = await collections(db).jobs.find().sort({ sourceJobId: 1 }).toArray();
    expect(jobs.map((j) => [j.eligibilityStatus, j.minimumEducation])).toEqual([["not_eligible", "bachelor"], ["eligible", "class8"], ["eligible", "ssc"]]);
    expect(jobs[2]).toMatchObject({ salaryMin: 20000, salaryMax: 48400, grade: 20, ageMax: 32 });
    expect(await collections(db).logs.countDocuments({ status: "success" })).toBe(1);
  });

  it("downloads a circular shared by several posts only once", async () => {
    const adapter = fakeAdapter([officer(), driver(), support()]);
    await run(adapter);
    expect(adapter.downloadCircular).toHaveBeenCalledTimes(1);
  });

  it("is idempotent: a second run inserts and downloads nothing", async () => {
    await run(fakeAdapter([driver(), support()]));
    const again = fakeAdapter([driver(), support()]);
    const summary = await run(again, later(6));
    expect(summary).toMatchObject({ totalInserted: 0, totalUpdated: 0, totalSkipped: 2, totalProcessed: 0 });
    expect(again.fetchDetails).not.toHaveBeenCalled();
    expect(again.downloadCircular).not.toHaveBeenCalled();
    expect(await collections(db).jobs.countDocuments()).toBe(2);
  });

  it("rechecks details daily but reuses the stored circular", async () => {
    await run(fakeAdapter([driver()]));
    const next = fakeAdapter([driver()]);
    await run(next, later(25));
    expect(next.fetchDetails).toHaveBeenCalledTimes(1);
    expect(next.downloadCircular).not.toHaveBeenCalled();
  });

  it("the database itself refuses duplicate source ids", async () => {
    await run(fakeAdapter([driver()]));
    const { _id, ...copy } = (await collections(db).jobs.findOne())!;
    expect(_id).toBeDefined();
    await expect(db.collection("jobs").insertOne(copy)).rejects.toMatchObject({ code: 11000 });
  });

  it("hides the same vacancy reposted under a new id", async () => {
    await run(fakeAdapter([support()]));
    await run(fakeAdapter([support(), { ...support(), sourceJobId: "77" }]), later(1));
    expect(await collections(db).jobs.countDocuments()).toBe(2);
    expect((await listPublicJobs(db, query(), later(1))).total).toBe(1);
  });

  it("keeps stored jobs when the source is down, and records the failure", async () => {
    await run(fakeAdapter([driver()]));
    const summary = await run(fakeAdapter([], { fetchListings: async () => { throw new HttpError("connect ETIMEDOUT", { retryable: true }); } }), later(6));
    expect(summary.status).toBe("failed");
    expect(summary.errors[0]).toMatchObject({ stage: "listings" });
    expect((await listPublicJobs(db, query(), later(6))).total).toBe(1);
  });

  it("continues past one failing job and retries it later", async () => {
    let fail = true;
    const base = fakeAdapter([driver(), support()]);
    const adapter = { ...base, fetchDetails: vi.fn(async (id: string) => {
      if (id === "2" && fail) throw new HttpError("HTTP 503", { status: 503, retryable: true });
      return base.fetchDetails(id);
    }) };
    expect(await run(adapter)).toMatchObject({ status: "partial", totalFailed: 1, totalEligible: 1 });
    fail = false;
    expect(await run(adapter, later(6))).toMatchObject({ status: "success", totalEligible: 1, totalFailed: 0 });
    expect((await listPublicJobs(db, query(), later(6))).total).toBe(2);
  });

  it("stops at its time budget and resumes from there", async () => {
    const adapter = fakeAdapter([officer(), driver(), support()]);
    expect(await run(adapter, NOW, 0)).toMatchObject({ status: "partial", totalInserted: 3, totalProcessed: 0, remaining: 3 });
    expect(await run(adapter, later(0.1))).toMatchObject({ status: "success", totalInserted: 0, totalProcessed: 3, remaining: 0 });
  });

  it("refuses to overlap, but takes over an abandoned lock", async () => {
    const adapter = fakeAdapter([driver()]);
    await collections(db).locks.insertOne({ _id: "collect:teletalk", owner: "other", expiresAt: later(0.2) });
    await expect(run(adapter)).rejects.toMatchObject({ name: "CollectionLockedError" });
    expect(adapter.fetchListings).not.toHaveBeenCalled();
    expect((await run(adapter, later(1))).status).toBe("success");
    expect(await collections(db).locks.countDocuments()).toBe(0);
  });

  it("sends an unreadable circular to review", async () => {
    await run(fakeAdapter([driver()], { downloadCircular: async () => new TextEncoder().encode("404 Not Found!") }));
    expect(await collections(db).jobs.findOne()).toMatchObject({ eligibilityStatus: "needs_review", eligibilityReason: "circular_unreadable" });
  });

  it("withdraws the old verdict when the post itself changes and cannot be rechecked", async () => {
    await run(fakeAdapter([driver()]));
    await run(fakeAdapter([driver({ job_title: "Engineer", job_title_bn: "প্রকৌশলী" })], {
      fetchDetails: async () => { throw new HttpError("HTTP 500", { status: 500, retryable: true }); },
    }), later(6));
    expect((await listPublicJobs(db, query(), later(6))).total).toBe(0);
  });
});

describe("expiry and withdrawal", () => {
  it("expires past deadlines, keeps the record, and revives it when extended", async () => {
    await run(fakeAdapter([driver()]));
    const after = new Date("2027-01-10T11:00:01Z");
    expect((await listPublicJobs(db, query(), after)).total).toBe(0); // hidden even before the next run
    expect((await run(fakeAdapter([driver()]), after)).totalExpired).toBe(1);
    expect(await collections(db).jobs.findOne()).toMatchObject({ status: "expired" });
    await run(fakeAdapter([driver({ deadline_date: "2027-01-20T11:00:00.000Z" })]), new Date("2027-01-10T12:00:00Z"));
    expect(await collections(db).jobs.findOne()).toMatchObject({ status: "active" });
  });
  it("never expires a job without a reliable deadline", async () => {
    await run(fakeAdapter([driver({ deadline_date: "to be announced" })]));
    expect((await run(fakeAdapter([driver({ deadline_date: "to be announced" })]), later(24 * 400))).totalExpired).toBe(0);
    expect(await collections(db).jobs.findOne()).toMatchObject({ status: "active", deadline: null });
  });
  it("hides a job removed from a complete listing, but not from a partial one", async () => {
    await run(fakeAdapter([driver(), support()]));
    await run(fakeAdapter([support()], { fetchListings: async () => ({ listings: [support()], fetched: 1, invalid: 0, complete: false }) }), later(1));
    expect((await listPublicJobs(db, query(), later(1))).total).toBe(2);
    await run(fakeAdapter([support()]), later(2));
    expect((await listPublicJobs(db, query(), later(2))).total).toBe(1);
  });
});

describe("public queries", () => {
  beforeEach(async () => {
    await run(fakeAdapter([officer(), driver({ deadline_date: "2027-01-02T11:00:00.000Z" }), support()]));
  });
  it("shows only verified eligible jobs", async () => {
    const { jobs, total } = await listPublicJobs(db, query(), NOW);
    expect(total).toBe(2);
    expect(jobs.map((j) => j.title).sort()).toEqual(["Driver", "Office Support Staff"]);
    const hidden = await collections(db).jobs.findOne({ sourceJobId: "1" });
    expect(await getPublicJob(db, hidden!._id.toHexString())).toBeNull();
    expect(await getPublicJob(db, "not-an-id")).toBeNull();
  });
  it("searches in both languages and treats input as plain text", async () => {
    expect((await listPublicJobs(db, query({ q: "চালক" }), NOW)).total).toBe(1);
    expect((await listPublicJobs(db, query({ q: "madrasha support" }), NOW)).total).toBe(1);
    expect((await listPublicJobs(db, query({ q: ".*" }), NOW)).total).toBe(0);
  });
  it("filters, sorts and paginates", async () => {
    expect((await listPublicJobs(db, query({ deadline: "7" }), NOW)).total).toBe(1);
    expect((await listPublicJobs(db, query({ education: "ssc" }), NOW)).jobs[0]!.title).toBe("Office Support Staff");
    expect((await listPublicJobs(db, query({ sort: "deadline" }), NOW)).jobs[0]!.title).toBe("Driver");
    const page2 = await listPublicJobs(db, query({ limit: "1", page: "2", sort: "deadline" }), NOW);
    expect(page2).toMatchObject({ page: 2, totalPages: 2, total: 2 });
    expect(page2.jobs[0]!.title).toBe("Office Support Staff");
  });
  it("counts from stored data", async () => {
    expect(await getJobStats(db, NOW)).toMatchObject({ totalEligible: 2, openEligible: 2, underReview: 0 });
  });
  it("shows the same numbers on the landing page as in the lists it links to", async () => {
    const { jobs } = collections(db);
    await jobs.updateOne({ title: "Driver" }, { $set: { publishedAt: later(48) } }); // Announced, applications not open yet.
    const stats = await getJobStats(db, NOW);
    expect(stats).toMatchObject({ openEligible: 2, applyingNow: 1, byEducation: { hsc: 0, ssc: 1, class8: 1 }, publishedThisWeek: 1, closingThisWeek: 1 });
    expect((await listPublicJobs(db, query({ published: "7" }), NOW)).total).toBe(stats.publishedThisWeek);
    expect((await listPublicJobs(db, query({ published: "30" }), NOW)).total).toBe(2);
    expect((await listPublicJobs(db, query({ deadline: "7" }), NOW)).total).toBe(stats.closingThisWeek);
    for (const level of ["hsc", "ssc", "class8"] as const) expect((await listPublicJobs(db, query({ education: level }), NOW)).total).toBe(stats.byEducation[level]);
  });
});
