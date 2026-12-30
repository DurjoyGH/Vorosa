import { describe, expect, it } from "vitest";
import { buildGuide } from "@/lib/application-guide/extract-guide";
import { guideForJob, type GuideJob } from "@/lib/application-guide/for-job";
import type { InstructionPage } from "@/lib/application-guide/types";
import { fixture } from "./helpers";

const NOW = new Date("2026-12-31T00:00:00Z");
const ocr = (name: string, titles: { serial: number; title: string }[] = []) => buildGuide(fixture(name), "ocr", titles, NOW);
const job = (over: Partial<GuideJob> = {}): GuideJob => ({
  applicationUrl: "https://dckushtia.teletalk.com.bd/dckushtia2026/", deadline: new Date("2027-01-10T11:00:00Z"), grade: 16, serial: 1, ...over,
});
/** The same page with one line of the second reading changed. */
const misread = (name: string, from: RegExp, to: string): InstructionPage[] => {
  const pages = fixture(name);
  let hits = 0;
  for (const p of pages) p.readings[1] = p.readings[1]!.map(([t, c]) => { const r = t.replace(from, to); if (r !== t) hits++; return [r, c]; });
  if (hits === 0) throw new Error("The pattern did not match any line");
  return pages;
};

describe("checking two readings of a scan against each other", () => {
  it("verifies values that both readings give", () => {
    const g = ocr("dcfeni");
    expect(g.photoSize).toMatchObject({ value: { width: 300, height: 300 }, state: "verified", page: 3 });
    expect(g.sms).toMatchObject({ value: { code: "DCFENI", number: "16222" }, state: "verified", page: 4 });
    expect(g.closesAt).toMatchObject({ value: "2027-01-17T23:59:00+06:00", state: "verified" });
    expect(g.confidence).toBeGreaterThan(70);
  });

  it("withholds a value only one reading gives, and says where to look", () => {
    // Real case: "100KB" became "১০০৫৮".
    expect(ocr("dckushtia").photoMaxKb).toEqual({ value: null, state: "needs_review", page: 2, confidence: 0 });
  });

  it("lets a further reading settle a value one reading could not make out, but not one it contradicts", () => {
    const [clear, blank, wrong] = ["ছবি (300 x 300 pixel)", "ছবি (3oo x 3oo pixel)", "ছবি (300 x 800 pixel)"].map((t): [string, number][] => [[t, 90]]);
    const size = (...readings: [string, number][][]) => buildGuide([{ page: 1, readings }], "ocr", [], NOW).photoSize?.state;
    expect([size(clear!, blank!), size(clear!, blank!, clear!), size(clear!, clear!, wrong!)]).toEqual(["needs_review", "verified", "needs_review"]);
  });

  it("rejects fee groups that overlap, even when all readings agree", () => {
    // Real case: every reading takes "1 to ৪" for "1 to ৮", although serial 5 has its own fee.
    const g = ocr("ccffd");
    expect(g.fees.filter((f) => f.value?.group === "general")).toEqual([]);
    expect(g.feesComplete).toBe(false);
  });

  it.each([
    ["fee", misread("dcfeni", /১১২/g, "১১৭"), (g: ReturnType<typeof ocr>) => g.fees.filter((f) => f.value?.total === 112 || f.value?.total === 117)],
    ["SMS code", misread("dcfeni", /DCFENI/g, "DCFEN1"), (g: ReturnType<typeof ocr>) => [g.sms].filter((f) => f?.value)],
    ["photo size", misread("dcfeni", /300 pixel/g, "800 pixel"), (g: ReturnType<typeof ocr>) => [g.photoSize].filter((f) => f?.value)],
    ["deadline", misread("dcfeni", /১৭\/০১/g, "১১/০১"), (g: ReturnType<typeof ocr>) => [g.closesAt].filter((f) => f?.value)],
    ["payment time", misread("dcfeni", /৭২/g, "৪৮"), (g: ReturnType<typeof ocr>) => [g.payWithinHours].filter((f) => f?.value)],
  ])("never verifies a %s the readings disagree on", (_, pages, values) => {
    expect(values(buildGuide(pages, "ocr", [], NOW))).toEqual([]);
  });

  describe("fees over several readings", () => {
    const sentence = (who: string, fee: number, charge: number, total = fee + charge) => `${who} পরীক্ষার ফি বাবদ ${fee}/- টাকা ও সার্ভিস চার্জ ${charge}/- টাকাসহ মোট ${total}/- টাকা।`;
    const start = "Teletalk mobile নম্বরের মাধ্যমে";
    const one = `${start} ক্রমিক 1 হতে 4 পদের জন্য`;
    const guide = (...readings: string[]) => buildGuide([{ page: 1, readings: readings.map((t) => [[t, 95]]) }], "ocr", [], NOW);

    it("drops a fee when any reading gives the same posts another amount", () => {
      const [good, other] = [sentence(one, 100, 12), sentence(one, 150, 18)];
      expect(guide(good, good).fees.map((f) => f.value?.total)).toEqual([112]);
      expect(guide(good, good, other).fees).toEqual([]);
    });

    it("does not call the fees complete while a group was seen in one reading only", () => {
      const [first, second] = [sentence(one, 100, 12), sentence(" ক্রমিক 5 পদের জন্য", 50, 6)];
      expect(guide(first + second, first + second)).toMatchObject({ feesComplete: true, fees: [{ value: { total: 112 } }, { value: { total: 56 } }] });
      expect(guide(first + second, first, first)).toMatchObject({ feesComplete: false, fees: [{ value: { total: 112 } }] });
    });
  });

  it("never verifies a scan that was read only once", () => {
    const pages = fixture("dcfeni").map((p) => ({ ...p, readings: [p.readings[0]!] }));
    const g = buildGuide(pages, "ocr", [], NOW);
    expect([g.photoSize?.state, g.sms?.state, g.closesAt?.state, g.fees.length]).toEqual(["needs_review", "needs_review", "needs_review", 0]);
  });

  it("does not trust values read with low confidence", () => {
    const pages = fixture("dcfeni").map((p) => ({ ...p, readings: p.readings.map((r) => r.map(([t]): [string, number] => [t, 40])) }));
    const g = buildGuide(pages, "ocr", [], NOW);
    expect([g.photoSize?.value, g.sms?.value, g.fees.length, g.state]).toEqual([null, null, 0, "needs_review"]);
  });

  it("produces no guide from pages without instructions", () => {
    const g = buildGuide([{ page: 1, readings: [[["নিয়োগ বিজ্ঞপ্তি", 95]], [["নিয়োগ বিজ্ঞপ্তি", 95]]] }], "ocr", [], NOW);
    expect(g).toMatchObject({ state: "needs_review", sms: null, fees: [], photoSize: null, steps: [], documents: [] });
  });
});

describe("the guide of one job", () => {
  const FENI = { applicationUrl: "http://dcfeni.teletalk.com.bd/dcfeni202608/", deadline: new Date("2027-01-17T17:45:00Z"), grade: null };
  const bbs = { applicationUrl: "https://bbs.teletalk.com.bd/", deadline: new Date("2026-12-31T11:00:00Z") };
  const total = (g: ReturnType<typeof ocr>, j: GuideJob) => guideForJob(g, j).fee?.value?.total ?? null;
  const confirmed = (name: string, ...serials: number[]) => ({ ...ocr(name), serials });

  it("gives each post its own fee when several posts share a circular", () => {
    const g = confirmed("bbs", 3, 16);
    expect(guideForJob(g, job({ ...bbs, serial: 3 }))).toMatchObject({ fee: { state: "verified", value: { fee: 100, charge: 12, total: 112 } }, reducedFee: { value: { total: 56 } } });
    expect(total(g, job({ ...bbs, serial: 16, grade: 20 }))).toBe(56);
  });

  it("does not pick a fee when the serial number was not confirmed, and lists the choices", () => {
    const own = guideForJob(ocr("bbs"), job({ ...bbs, serial: 3, grade: null }));
    expect(own.fee).toEqual({ value: null, state: "needs_review", page: 3, confidence: 0 });
    expect(own.feeOptions.map((o) => o.total)).toEqual([112, 56]);
    expect(own.state).toBe("partially_verified");
  });

  it("accepts a counted serial number when the pay grade points to the same fee", () => {
    expect(total(ocr("bbs"), job({ ...bbs, serial: 3, grade: 16 }))).toBe(112);
    expect(total(ocr("bbs"), job({ ...bbs, serial: 16, grade: 20 }))).toBe(56);
    // Counted in one group, paid like another: the count or the range is wrong.
    expect(total(ocr("bbs"), job({ ...bbs, serial: 15, grade: 16 }))).toBeNull();
  });

  it("withholds a fee that does not fit the post's pay grade", () => {
    // A misread range would otherwise give a grade 16 post the fee of grade 20.
    expect(total(confirmed("bbs", 16), job({ ...bbs, serial: 16, grade: 16 }))).toBeNull();
    expect(total(ocr("dckushtia"), job({ grade: 20 }))).toBeNull();
  });

  it("does not trust the range of a scanned fee when other fees could not be read", () => {
    const g = { ...confirmed("bbs", 3), feesComplete: false };
    expect(total(g, job({ ...bbs, serial: 3, grade: null }))).toBeNull();
    expect(guideForJob(g, job({ ...bbs, serial: 3, grade: null })).feeOptions).toEqual([]);
    expect(total(g, job({ ...bbs, serial: 3, grade: 16 }))).toBe(112);
  });

  it("uses the pay grade when fees are stated by grade", () => {
    const at = { applicationUrl: "http://brri.teletalk.com.bd/", deadline: new Date("2027-01-11T11:00:00Z"), serial: null };
    expect([16, 20, 9].map((grade) => total(ocr("brri"), job({ ...at, grade })))).toEqual([112, 56, null]);
  });

  it("does not apply an all-posts fee when another fee statement was unclear", () => {
    expect(total({ ...ocr("dckushtia"), feesComplete: false }, job())).toBeNull();
  });

  it("marks what is missing instead of calling the guide verified", () => {
    const own = guideForJob(ocr("dckushtia"), job());
    expect([own.state, own.unverified, own.fee?.value?.total]).toEqual(["partially_verified", ["dates", "photo", "signature"], 112]);
  });

  it("warns when the circular and the listing give different deadlines", () => {
    const g = ocr("dcfeni");
    expect(guideForJob(g, job(FENI)).deadlineConflict).toBe(false);
    const conflict = guideForJob(g, job({ ...FENI, deadline: new Date("2027-01-10T11:00:00Z") }));
    expect([conflict.deadlineConflict, conflict.unverified.includes("dates")]).toEqual([true, true]);
  });

  it("does not call the deadline confirmed when only the listing gives it", () => {
    const g = { ...ocr("dcfeni"), closesAt: { value: null, state: "needs_review" as const, page: 3, confidence: 0 } };
    expect(guideForJob(g, job(FENI)).unverified).toContain("dates");
    expect(guideForJob({ ...g, closesAt: null }, job(FENI)).unverified).toContain("dates");
    expect(guideForJob(ocr("dcfeni"), job(FENI)).unverified).not.toContain("dates");
  });

  it("says that the papers are incomplete when no list for the viva was found", () => {
    const g = ocr("dcfeni");
    expect(guideForJob(g, job(FENI)).unverified).not.toContain("documents");
    expect(guideForJob({ ...g, documents: g.documents.filter((d) => ["photo", "signature", "user_id"].includes(d.kind)) }, job(FENI)).unverified).toContain("documents");
  });

  it("recognises its own application site in spite of misread letters", () => {
    const g = { ...ocr("dcfeni"), sms: null };
    expect(guideForJob({ ...g, hosts: ["ydefeni"] }, job(FENI)).siteConflict).toBe(false);
    // Real case: the code RRFRANG belongs to rrfrangpur.teletalk.com.bd.
    expect(guideForJob({ ...ocr("dcfeni"), hosts: ["dcfeni"] }, job({ ...FENI })).siteConflict).toBe(false);
  });

  it("withholds everything when the circular names another office's application site", () => {
    const own = guideForJob(ocr("dcfeni"), job({ applicationUrl: "https://gsb.teletalk.com.bd/" }));
    expect(own).toMatchObject({ state: "needs_review", siteConflict: true, sms: null, fee: null, photoSize: null, steps: [], documents: [] });
  });
});
