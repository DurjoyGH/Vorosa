import { readFileSync } from "node:fs";
import { MongoClient, type Db } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GUIDE_VERSION } from "@/lib/application-guide/extract-guide";
import type { InstructionReader } from "@/lib/application-guide/read-circular";
import type { InstructionPage, ReadLine } from "@/lib/application-guide/types";
import type { SourceAdapter } from "@/lib/collectors";
import { normalizeListing } from "@/lib/collectors/teletalk/normalize";
import { collections, ensureIndexes } from "@/lib/db/collections";
import { getExampleGuide, getPublicJob, getPublicJobWithGuide, listPublicJobs } from "@/lib/jobs/queries";
import { parseJobQuery } from "@/lib/jobs/query-params";
import type { ScanReader } from "@/lib/ocr/read-scans";
import { runCollection } from "@/lib/scheduler/collect";
import type { OcrPage } from "@/lib/types";

let server: MongoMemoryServer, client: MongoClient, db: Db;
const NOW = new Date("2026-12-29T06:00:00Z");
const later = (hours: number) => new Date(NOW.getTime() + hours * 3_600_000);

const gsb = new Uint8Array(readFileSync("tests/fixtures/circular-gsb.pdf"));
/** An empty page, which counts as scanned; the readers below supply what it "shows". */
const blank = new TextEncoder().encode(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);

const listing = (id: number, titleBn: string, vacancy: string, site: string, deadline: string) =>
  normalizeListing({
    job_primary_id: id, job_id: `GJOB${id}`, job_title: `Post ${id}`, job_title_bn: titleBn, vacancy, organization_id: 9, org_name: "Office", org_name_bn: null, short_name: "X",
    application_site_url: site, published_date: "2026-12-10T04:00:00.000Z", deadline_date: deadline,
  })!;
const scanned = () => [listing(1, "অফিস সহায়ক", "06", "https://bbs.teletalk.com.bd/", "2026-12-31T11:00:00.000Z"), listing(2, "হিসাব সহকারী", "02", "https://bbs.teletalk.com.bd/", "2026-12-31T11:00:00.000Z")];

const adapterFor = (listings: ReturnType<typeof scanned>, bytes: Uint8Array) =>
  ({
    source: "teletalk",
    fetchListings: vi.fn(async () => ({ listings, fetched: listings.length, invalid: 0, complete: true })),
    fetchDetails: vi.fn(async () => ({ ageMin: 18, ageMax: 32, advertisementNo: "5", circularUrl: "https://alljobs.teletalk.com.bd/media/shared.pdf" })),
    circularSize: vi.fn(async () => 500 as number | null),
    downloadCircular: vi.fn(async () => bytes.slice()),
  }) satisfies SourceAdapter;

const SSC = "কোনো স্বীকৃত বোর্ড হতে মাধ্যমিক স্কুল সার্টিফিকেট বা সমমানের পরীক্ষায় উত্তীর্ণ";
const row = (...texts: string[]): OcrPage["rows"][number] => ({
  cells: texts.map((text) => { const words = text.split(" ").map((t): [string, number] => [t, 94]); return [{ words, second: words, unread: 0 }]; }), nearBottom: false,
});
/** Seventeen posts, as in the circular whose instructions are used here; the fee changes after the fourteenth. */
const table: OcrPage = {
  rows: Array.from({ length: 17 }, (_, i) =>
    i === 0 ? row("১", "হিসাব সহকারী", "০২", "গ্রেড-১৬ ২১,৯০০-৫২,৯০০/-", SSC) : i === 15 ? row("১৬", "অফিস সহায়ক", "০৬", "গ্রেড-২০ ২০,০০০-৪৮,৪০০/-", SSC) : row(`${i + 1}`, "ভিন্ন পদ", "০১", "গ্রেড-২০ ২০,০০০-৪৮,৪০০/-", SSC)),
};
const scanReader = (): ScanReader => ({ read: async (_b, _f, onPage) => onPage(table, 1), close: async () => {} });

const bbs: InstructionPage[] = JSON.parse(readFileSync("tests/fixtures/instructions/bbs.json", "utf8"));
/** Shows the stored pages of a real circular instead of running OCR. */
const instructionReader = (pages: InstructionPage[] = bbs, failAt = Infinity) => {
  let calls = 0;
  const read = vi.fn(async (page: number, reading: number): Promise<ReadLine[]> => {
    if (++calls > failAt) throw new Error("worker died");
    return pages[page - 1]!.readings[reading] ?? pages[page - 1]!.readings[0]!;
  });
  const reader: InstructionReader = { open: vi.fn(async (_bytes, work) => work({ pageCount: pages.length, read })), close: vi.fn(async () => {}) };
  return { reader, read };
};
const run = (adapter: SourceAdapter, reader: InstructionReader, now = NOW, budgetMs = 60_000) =>
  runCollection({ db, adapter, trigger: "cli", now: () => now, budgetMs, createScanReader: async () => scanReader(), createInstructionReader: async () => reader });
const idOf = async (n: number) => (await collections(db).jobs.findOne({ sourceJobId: { $regex: `${n}$` } }))!._id.toHexString();
const guideOf = async (n: number) => (await getPublicJobWithGuide(db, await idOf(n)))!.guide;

beforeAll(async () => {
  server = await MongoMemoryServer.create();
  client = await new MongoClient(server.getUri()).connect();
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});
beforeEach(async () => {
  db = client.db("guides");
  await db.dropDatabase();
  await ensureIndexes(db);
});

describe("application guides", () => {
  it("builds one guide for all posts of a circular, and gives each post its own fee", async () => {
    const { reader } = instructionReader();
    expect(await run(adapterFor(scanned(), blank), reader)).toMatchObject({ status: "success", totalEligible: 2, guidesBuilt: 1, guidesRemaining: 0 });
    expect(reader.open).toHaveBeenCalledTimes(1);
    expect(await collections(db).circulars.countDocuments({ "guide.version": GUIDE_VERSION })).toBe(1);
    const [support, clerk] = [await guideOf(1), await guideOf(2)];
    expect([clerk!.fee?.value?.total, support!.fee?.value?.total]).toEqual([112, 56]);
    expect([clerk!.scanDerived, clerk!.sms?.value, support!.sms?.value]).toEqual([true, { code: "BBS", number: "16222" }, { code: "BBS", number: "16222" }]);
    // Shared instructions live with the circular, not in every job.
    expect(await collections(db).jobs.findOne({ guide: { $exists: true } } as object)).toBeNull();
  });

  it("does not download or read an unchanged circular again, even to apply newer rules", async () => {
    const adapter = adapterFor(scanned(), blank);
    await run(adapter, instructionReader().reader);
    const downloads = adapter.downloadCircular.mock.calls.length;
    const again = instructionReader();
    expect(await run(adapter, again.reader, later(6))).toMatchObject({ guidesBuilt: 0 });
    await collections(db).circulars.updateMany({}, { $set: { "guide.version": 0 } });
    expect(await run(adapter, again.reader, later(12))).toMatchObject({ guidesBuilt: 1, guidesRemaining: 0 });
    expect(again.read).not.toHaveBeenCalled();
    expect(adapter.downloadCircular.mock.calls.length).toBe(downloads);
    expect((await guideOf(2))!.fee?.value?.total).toBe(112);
  });

  it("resumes after a failure without reading finished pages again", async () => {
    const adapter = adapterFor(scanned(), blank);
    expect(await run(adapter, instructionReader(bbs, 2).reader)).toMatchObject({ status: "partial", guidesBuilt: 0, guidesRemaining: 1 });
    expect(await guideOf(1)).toBeNull();
    const next = instructionReader();
    expect(await run(adapter, next.reader, later(6))).toMatchObject({ status: "success", guidesBuilt: 1 });
    expect(next.read.mock.calls[0]).toEqual([3, 0]);
  });

  it("gives up after three failures with a guide that asks for a review", async () => {
    const adapter = adapterFor(scanned(), blank);
    const broken = instructionReader(bbs, 0);
    for (let i = 0; i < 5; i++) await run(adapter, broken.reader, later(i));
    expect(broken.read).toHaveBeenCalledTimes(3);
    expect(await guideOf(1)).toMatchObject({ state: "needs_review", fee: null, sms: null, photoSize: null, steps: [], documents: [] });
  });

  it("reads nothing when the time budget is used up", async () => {
    const { reader } = instructionReader();
    const adapter = adapterFor(scanned(), blank);
    await run(adapter, instructionReader(bbs, 0).reader);
    expect(await run(adapter, reader, later(6), 0)).toMatchObject({ status: "partial", guidesRemaining: 1 });
    expect(reader.open).not.toHaveBeenCalled();
  });

  it("does not attach instructions from a file that changed at the source", async () => {
    const adapter = adapterFor(scanned(), blank);
    await run(adapter, instructionReader(bbs, 0).reader);
    adapter.downloadCircular.mockResolvedValue(gsb.slice());
    const { reader } = instructionReader();
    expect(await run(adapter, reader, later(6))).toMatchObject({ status: "partial", guidesBuilt: 0 });
    expect(reader.open).not.toHaveBeenCalled();
  });

  it("reads a circular with a text layer without OCR", async () => {
    const { reader } = instructionReader();
    const post = listing(7, "ওয়েল্ডার", "2", "https://gsb.teletalk.com.bd/", "2027-01-06T11:00:00.000Z");
    const summary = await run(adapterFor([post], gsb), reader);
    expect(reader.open).not.toHaveBeenCalled();
    expect(summary).toMatchObject({ totalEligible: 1, guidesBuilt: 1 });
    expect(await guideOf(7)).toMatchObject({ state: "verified", scanDerived: false, sms: { value: { code: "GSB" } }, fee: { value: { total: 112 } } });
  });

  it("keeps job pages and lists working for records without a guide", async () => {
    await run(adapterFor(scanned(), blank), instructionReader().reader);
    await collections(db).circulars.updateMany({}, { $unset: { guide: "" } });
    const id = await idOf(1);
    const { guide, ...job } = (await getPublicJobWithGuide(db, id))!;
    expect(guide).toBeNull();
    expect(job).toEqual(await getPublicJob(db, id));
    expect((await listPublicJobs(db, parseJobQuery({}), NOW)).jobs[0]).not.toHaveProperty("guide");
  });

  it("offers a fully verified guide of an open post as the example, and none otherwise", async () => {
    expect(await getExampleGuide(db, NOW)).toBeNull();
    const post = listing(7, "ওয়েল্ডার", "2", "https://gsb.teletalk.com.bd/", "2027-01-06T11:00:00.000Z");
    await run(adapterFor([post], gsb), instructionReader().reader);
    expect(await getExampleGuide(db, NOW)).toMatchObject({ id: await idOf(7), guide: { state: "verified" } });
    expect(await getExampleGuide(db, later(24 * 30))).toBeNull();
    await collections(db).circulars.updateMany({}, { $set: { "guide.state": "partially_verified" } });
    expect(await getExampleGuide(db, NOW)).toBeNull();
  });

  it("leaves circulars without an eligible post alone", async () => {
    const { reader } = instructionReader();
    await run(adapterFor([listing(3, "সহকারী প্রকৌশলী", "02", "https://bbs.teletalk.com.bd/", "2026-12-31T11:00:00.000Z")], blank), reader);
    expect(reader.open).not.toHaveBeenCalled();
  });
});
