import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { InstructionReader } from "@/lib/application-guide/read-circular";
import type { SourceAdapter } from "@/lib/collectors";
import { normalizeListing } from "@/lib/collectors/teletalk/normalize";
import { collections, ensureIndexes } from "@/lib/db/collections";
import { parseJobQuery } from "@/lib/jobs/query-params";
import { listPublicJobs } from "@/lib/jobs/queries";
import type { ScanReader } from "@/lib/ocr/read-scans";
import { runCollection } from "@/lib/scheduler/collect";
import type { NormalizedListing, OcrPage } from "@/lib/types";

let server: MongoMemoryServer, client: MongoClient, db: Db;
const NOW = new Date("2026-12-29T06:00:00Z");
const later = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);

/** A PDF with one empty page, which the text extractor reports as scanned. */
const blank = (note = "") =>
  new TextEncoder().encode(
    `%PDF-1.4\n%${note}\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n` +
      `3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`,
  );

const listing = (id: number, titleBn: string, vacancy: string, organization = 9): NormalizedListing =>
  normalizeListing({
    job_primary_id: id, job_id: `GJOB${id}`, job_title: `Post ${id}`, job_title_bn: titleBn, vacancy, organization_id: organization,
    org_name: `Office ${organization}`, org_name_bn: null, short_name: "DC", application_site_url: "https://dc.teletalk.com.bd/",
    published_date: "2026-12-10T04:00:00.000Z", deadline_date: "2027-01-10T11:00:00.000Z",
  })!;
const support = () => listing(1, "অফিস সহায়ক", "06");
const clerk = () => listing(2, "প্রধান সহকারী", "02");

const adapterFor = (listings: NormalizedListing[], overrides: Partial<SourceAdapter> = {}) =>
  ({
    source: "teletalk",
    fetchListings: vi.fn(async () => ({ listings, fetched: listings.length, invalid: 0, complete: true })),
    fetchDetails: vi.fn(async (id: string) => ({ ageMin: 18, ageMax: 32, advertisementNo: "5", circularUrl: `https://alljobs.teletalk.com.bd/media/${id}.pdf` })),
    circularSize: vi.fn(async () => 500 as number | null),
    downloadCircular: vi.fn(async () => blank()),
    ...overrides,
  }) satisfies SourceAdapter;

const cell = (text: string, confidence = 94) => {
  const words = text.split(" ").map((t): [string, number] => [t, confidence]);
  return [{ words, second: words, unread: 0 }];
};
const SSC = "কোনো স্বীকৃত বোর্ড হতে মাধ্যমিক স্কুল সার্টিফিকেট বা সমমানের পরীক্ষায় উত্তীর্ণ";
const DEGREE = "কোনো স্বীকৃত বিশ্ববিদ্যালয় হতে স্নাতক বা সমমানের ডিগ্রি";
const table = (confidence = 94): OcrPage => ({
  rows: [
    ["১", "অফিস সহায়ক", "০৬", "গ্রেড-২০ ২০,০০০-৪৮,৪০০/-", SSC],
    ["২", "প্রধান সহকারী", "০২", "গ্রেড-১৩ ২৪,০০০-৫৮,০০০/-", DEGREE],
  ].map((r) => ({ cells: r.map((t) => cell(t, confidence)), nearBottom: false })),
});

/** Delivers the given pages, honouring the resume point like the real reader. */
const readerFor = (pages: (OcrPage | null)[]) => {
  const reader = {
    read: vi.fn(async (_bytes, from, onPage) => {
      for (let i = from; i < pages.length; i++) await onPage(pages[i]!, pages.length);
    }) as ScanReader["read"],
    close: vi.fn(async () => {}),
  };
  return reader;
};
/** These tests are about reading requirements; their scans hold no application instructions. */
const noInstructions = async (): Promise<InstructionReader> => ({ open: async (_bytes, work) => work({ pageCount: 1, read: async () => [] }), close: async () => {} });
const run = (adapter: SourceAdapter, reader: ScanReader, now = NOW, budgetMs = 60_000) =>
  runCollection({ db, adapter, trigger: "cli", now: () => now, budgetMs, createScanReader: async () => reader, createInstructionReader: noInstructions });
const shown = async (now = NOW) => (await listPublicJobs(db, parseJobQuery({}), now)).jobs;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});
beforeEach(async () => {
  db = client.db("yourgoal_scans");
  await db.dropDatabase();
  await ensureIndexes(db);
});

describe("scanned circulars", () => {
  it("reads the scan once, judges each post, and labels what it publishes", async () => {
    const adapter = adapterFor([support(), clerk()]);
    const reader = readerFor([table()]);
    expect(await run(adapter, reader)).toMatchObject({ status: "success", scansRead: 1, scansRemaining: 0, totalEligible: 1, totalRejected: 1, totalNeedsReview: 0 });
    const [job, ...rest] = await shown();
    expect(rest).toEqual([]);
    expect(job).toMatchObject({
      titleBn: "অফিস সহায়ক", minimumEducation: "ssc", scanDerived: true, ocrConfidence: 94, salaryMin: 20000, salaryMax: 48400,
      circularUrl: "https://alljobs.teletalk.com.bd/media/1.pdf",
    });
    expect(adapter.fetchDetails).toHaveBeenCalledTimes(2);

    const again = readerFor([table()]);
    await run(adapter, again, later(6));
    expect(again.read).not.toHaveBeenCalled();
    expect(await shown(later(6))).toHaveLength(1);
  });

  it("keeps doubtful readings in review and off the site", async () => {
    expect(await run(adapterFor([support()]), readerFor([table(55)]))).toMatchObject({ totalEligible: 0, totalNeedsReview: 1 });
    expect(await collections(db).jobs.findOne()).toMatchObject({ eligibilityStatus: "needs_review", eligibilityReason: "ocr_uncertain", extraction: "ocr", ocrConfidence: 55 });
    expect(await shown()).toEqual([]);
  });

  it("resumes at the page where the last run stopped", async () => {
    const adapter = adapterFor([support()]);
    const stopped = readerFor([null, table()]);
    stopped.read = vi.fn(async (_bytes, _from, onPage) => onPage(null, 2));
    expect(await run(adapter, stopped)).toMatchObject({ status: "partial", scansRead: 0, scansRemaining: 1 });
    expect(await shown()).toEqual([]);
    const next = readerFor([null, table()]);
    expect(await run(adapter, next, later(6))).toMatchObject({ status: "success", scansRead: 1 });
    expect(vi.mocked(next.read).mock.calls[0]![1]).toBe(1);
    expect(await shown(later(6))).toHaveLength(1);
  });

  it("gives up on a scan that keeps failing, and leaves its posts in review", async () => {
    const adapter = adapterFor([support()]);
    const broken = { read: vi.fn(async () => { throw new Error("bad image"); }), close: async () => {} };
    for (let i = 0; i < 5; i++) await run(adapter, broken, later(i));
    expect(broken.read.mock.calls.length).toBe(3);
    expect(await collections(db).jobs.findOne()).toMatchObject({ eligibilityStatus: "needs_review", eligibilityReason: "scanned_circular" });
  });

  it("replaces the reader after a failure, so one bad scan does not spoil the next", async () => {
    const adapter = adapterFor([support(), clerk()], { circularSize: async () => null, downloadCircular: async (url: string) => blank(url) });
    const bad: ScanReader = { read: async () => { throw new Error("worker died"); }, close: vi.fn(async () => {}) };
    const readers = [bad, readerFor([table()])];
    const summary = await runCollection({ db, adapter, trigger: "cli", now: () => NOW, budgetMs: 60_000, createScanReader: async () => readers.shift()!, createInstructionReader: noInstructions });
    expect(summary).toMatchObject({ status: "partial", scansRead: 1, scansRemaining: 1 });
    expect(bad.close).toHaveBeenCalledTimes(1);
  });

  it("does not judge posts from a file that changed at the source while it was being read", async () => {
    let calls = 0;
    const adapter = adapterFor([support()], { downloadCircular: async () => blank(calls++ === 0 ? "" : "other") });
    const reader = readerFor([table()]);
    await run(adapter, reader);
    expect(reader.read).not.toHaveBeenCalled();
    expect(await shown()).toEqual([]);
  });

  it("starts no scan when the time budget is used up", async () => {
    const reader = readerFor([table()]);
    expect(await run(adapterFor([support()]), reader, NOW, 0)).toMatchObject({ status: "partial" });
    expect(reader.read).not.toHaveBeenCalled();
  });

  it("withdraws every post of a file that two organisations point to", async () => {
    await run(adapterFor([support()]), readerFor([table()]));
    expect(await shown()).toHaveLength(1);
    const other = listing(3, "অফিস সহায়ক", "06", 77);
    await run(adapterFor([support(), other]), readerFor([table()]), later(6));
    expect(await shown(later(6))).toEqual([]);
    expect(await collections(db).jobs.distinct("eligibilityReason")).toEqual(["circular_mismatch"]);
  });
});
