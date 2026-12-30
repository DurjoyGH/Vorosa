import { describe, expect, it } from "vitest";
import { normalizeListing } from "@/lib/collectors/teletalk/normalize";
import { parseDetails } from "@/lib/collectors/teletalk/details";

/** Shape copied from a real /published-jobs/search response. */
const raw = {
  job_primary_id: 15884,
  job_title: "Driver ",
  job_title_bn: "গাড়ি চালক",
  job_id: "GJOB15884",
  job_type: 1,
  vacancy: "08",
  vacancy_not_specific: false,
  application_site_url: "https://biwtc.teletalk.com.bd/",
  published_date: "2026-12-29T04:00:00.000Z",
  deadline_date: "2027-01-28T11:00:00.000Z",
  status: 5,
  organization_id: 277,
  job_location: "",
  salary: 0,
  view_count: 3017,
  org_name: "Bangladesh Inland Water Transport Corporation BIWTC",
  org_name_bn: "বাংলাদেশ অভ্যন্তরীণ নৌ-পরিবহন করপোরেশন",
  short_name: "BIWTC",
  website: "http://biwtc.gov.bd/",
};

describe("normalizeListing", () => {
  it("maps a source record to the internal shape", () => {
    const job = normalizeListing(raw)!;
    expect(job).toMatchObject({
      source: "teletalk",
      sourceJobId: "15884",
      title: "Driver",
      titleBn: "গাড়ি চালক",
      organizationShort: "BIWTC",
      vacancy: 8,
      applicationUrl: "https://biwtc.teletalk.com.bd/",
      jobDetailsUrl: "https://alljobs.teletalk.com.bd/jobs/government/277?jobId=15884",
    });
    expect(job.deadline?.toISOString()).toBe("2027-01-28T11:00:00.000Z");
  });

  it("keeps blank or placeholder source values as null instead of inventing them", () => {
    const job = normalizeListing({ ...raw, org_name_bn: null, job_title_bn: "  ", vacancy: "", deadline_date: "soon" })!;
    expect(job.location).toBeNull();
    expect(job.organizationBn).toBeNull();
    expect(job.titleBn).toBeNull();
    expect(job.vacancy).toBeNull();
    expect(job.deadline).toBeNull();
  });

  it("does not report a vacancy number the source marks as unspecified", () => {
    expect(normalizeListing({ ...raw, vacancy_not_specific: true })!.vacancy).toBeNull();
  });

  it.each([
    ["a private job", { ...raw, job_id: "PJOB1", job_type: 2 }],
    ["a record without a title", { ...raw, job_title: "", job_title_bn: null }],
    ["a record without an organisation", { ...raw, org_name: "", org_name_bn: null }],
    ["something that is not an object", "404 Not Found!"],
  ])("rejects %s", (_name, value) => {
    expect(normalizeListing(value)).toBeNull();
  });

  it("drops unsafe application links", () => {
    expect(normalizeListing({ ...raw, application_site_url: "javascript:alert(1)" })!.applicationUrl).toBeNull();
  });

  it("falls back to a stable fingerprint id when the source id is missing", () => {
    const { job_primary_id: _id, ...withoutId } = raw;
    const a = normalizeListing(withoutId)!;
    const b = normalizeListing({ ...withoutId, view_count: 9999 })!;
    expect(a.sourceJobId).toMatch(/^fp:[0-9a-f]{40}$/);
    expect(b.sourceJobId).toBe(a.sourceJobId);
    expect(normalizeListing({ ...withoutId, job_title: "Cook" })!.sourceJobId).not.toBe(a.sourceJobId);
  });

  it("changes the listing hash for real changes but not for view counts", () => {
    const base = normalizeListing(raw)!.listingHash;
    expect(normalizeListing({ ...raw, view_count: 1 })!.listingHash).toBe(base);
    expect(normalizeListing({ ...raw, deadline_date: "2027-02-05T11:00:00.000Z" })!.listingHash).not.toBe(base);
  });
});

describe("parseDetails", () => {
  const details = {
    id: 15884, min_age: 18, max_age: 32, advertisement_no: " 18.12.26 ",
    advertisement_file: "public/uploads/governments/jobs/advertisement-1798432773046.pdf",
  };
  it("builds the circular URL and age limits", () => {
    expect(parseDetails({ status: "success", details })).toEqual({
      ageMin: 18, ageMax: 32, advertisementNo: "18.12.26",
      circularUrl: "https://alljobs.teletalk.com.bd/media/public/uploads/governments/jobs/advertisement-1798432773046.pdf",
    });
  });
  it.each(["../../etc/passwd", "https://evil.example/x.pdf", "//evil.example/x.pdf", "", null])("refuses circular path %s", (file) => {
    expect(parseDetails({ status: "success", details: { ...details, advertisement_file: file } }).circularUrl).toBeNull();
  });
  it("ignores impossible ages", () => {
    expect(parseDetails({ status: "success", details: { ...details, min_age: 0, max_age: 500 } })).toMatchObject({ ageMin: null, ageMax: null });
  });
  it("throws on a malformed body", () => {
    expect(() => parseDetails("404 Not Found!")).toThrow();
    expect(() => parseDetails({ status: "success", details: null })).toThrow();
  });
});
