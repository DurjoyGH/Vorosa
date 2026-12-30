import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { extractCircular, type ExtractedCircular } from "@/lib/extractors/pdf-extractor";
import { evaluateJob } from "@/lib/eligibility/evaluate";

const load = async (name: string) => extractCircular(new Uint8Array(await readFile(`tests/fixtures/${name}`)));

describe("circulars with several posts (real PDFs)", () => {
  let dme: ExtractedCircular, gsb: ExtractedCircular, sylhet: ExtractedCircular;
  beforeAll(async () => {
    [dme, gsb, sylhet] = await Promise.all([load("circular-dme.pdf"), load("circular-gsb.pdf"), load("circular-dcsylhet.pdf")]);
  });

  it("finds every table row", () => {
    expect(dme.textKind).toBe("text");
    expect(dme.positions.map((p) => p.serial)).toEqual([1, 2, 3, 4, 5]);
    expect(gsb.positions.map((p) => p.serial)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    expect(sylhet.positions.map((p) => p.serial)).toEqual([1, 2]);
  });

  it("reads vacancy, pay scale and grade from the row", () => {
    expect(dme.positions[4]).toMatchObject({ vacancy: 2, payMin: 20000, payMax: 48400, grade: 20 });
    expect(gsb.positions[16]).toMatchObject({ vacancy: 7, grade: 20 });
    expect(gsb.positions[5]).toMatchObject({ title: expect.stringContaining("২"), grade: 16 });
    expect(sylhet.positions[1]!.vacancy).toBe(5);
    expect(sylhet.positions[0]).toMatchObject({ vacancy: 16, payMin: 23500, payMax: 56800, grade: 14 });
  });

  const dmeJobs: [string, string, number, string, string | null][] = [
    ["Administrative Officer", "প্রশাসনিক কর্মকর্তা", 1, "not_eligible", "bachelor|master"],
    ["Upper Division Assistant", "উচ্চমান সহকারী", 1, "not_eligible", "bachelor|master"],
    ["Computer Operator Cum Lab Assistant", "কম্পিউটার অপারেটর কাম ল্যাব এ্যাসিসটেন্ট", 1, "not_eligible", "bachelor"],
    ["Driver", "গাড়ী চালক", 1, "eligible", "class8"],
    ["Office Support Staff", "অফিস সহায়ক", 2, "eligible", "ssc"],
  ];
  it.each(dmeJobs)("DME: %s", (title, titleBn, vacancy, status, level) => {
    const r = evaluateJob({ title, titleBn, vacancy }, dme);
    expect(r.status).toBe(status);
    expect(level!.split("|")).toContain(r.minimumEducation);
  });

  const gsbJobs: [string, number, string, string, number][] = [
    ["ফটোজিওলজিক টেকনিশিয়ান", 1, "not_eligible", "bachelor", 1],
    ["পরীক্ষাগার সহকারী", 1, "not_eligible", "bachelor", 2],
    ["সাঁট-মুদ্রাক্ষরিক-কাম-কম্পিউটার অপারেটর", 2, "not_eligible", "bachelor", 3],
    ["ভূপদার্থিক সহকারী", 1, "not_eligible", "bachelor", 4],
    ["অফিস সহকারী-কাম-কম্পিউটার মুদ্রাক্ষরিক", 4, "eligible", "hsc", 5],
    ["ড্রাইভার গ্রেড-২", 4, "eligible", "class8", 6],
    ["ওয়েল্ডার", 2, "eligible", "ssc", 7],
    ["অটো ইলেকট্রিশিয়ান", 1, "eligible", "hsc", 8],
    ["বই বাঁধাইকার", 1, "eligible", "ssc", 9],
    ["ড্রিলিং এসিসটেন্ট গ্রেড-২", 1, "eligible", "hsc", 10],
    ["পরীক্ষাগার পরিচারক", 1, "eligible", "hsc", 11],
    ["ফিটারমেট", 1, "eligible", "ssc", 12],
    ["স্টোর সাহায্যকারী", 1, "eligible", "hsc", 13],
    ["ফেরোপ্রিন্টার", 1, "eligible", "ssc", 14],
    ["সেকশন কাটার", 1, "eligible", "hsc", 15],
    ["গ্রীজার", 1, "eligible", "class8", 16],
    ["অফিস সহায়ক", 7, "eligible", "class8", 17],
    ["নিরাপত্তা প্রহরী", 1, "eligible", "class8", 18],
    ["খালাসী", 1, "eligible", "class8", 19],
    ["মালী", 1, "eligible", "class8", 20],
    ["পরিচ্ছন্নতাকর্মী", 1, "eligible", "class8", 21],
  ];
  // Heavily garbled titles may fall back to review, but must never be matched to the wrong row.
  it.each(gsbJobs)("GSB: %s", (titleBn, vacancy, status, level, serial) => {
    const r = evaluateJob({ title: "", titleBn, vacancy }, gsb);
    if (r.status === "needs_review") {
      expect(r.reason).toBe("position_not_matched");
      return;
    }
    expect(r).toMatchObject({ status, minimumEducation: level });
    expect(r.position?.serial).toBe(serial);
  });
  it("matches the clear majority of garbled GSB titles", () => {
    const matched = gsbJobs.filter(([titleBn, vacancy]) => evaluateJob({ title: "", titleBn, vacancy }, gsb).position);
    expect(matched.length).toBeGreaterThanOrEqual(15);
  });

  it("Sylhet: separates the graduate post from the HSC post", () => {
    expect(evaluateJob({ title: "", titleBn: "ইউনিয়ন পরিষদ প্রশাসনিক কর্মকর্তা", vacancy: 16 }, sylhet).status).toBe("not_eligible");
    expect(evaluateJob({ title: "", titleBn: "হিসাব সহকারী কাম-কম্পিউটার অপারেটর", vacancy: 5 }, sylhet)).toMatchObject({
      status: "eligible", minimumEducation: "hsc",
    });
  });

  it("does not guess when the post is not in the circular or the vacancy disagrees", () => {
    expect(evaluateJob({ title: "", titleBn: "সহকারী প্রকৌশলী", vacancy: 1 }, dme).reason).toBe("position_not_matched");
    expect(evaluateJob({ title: "", titleBn: "অফিস সহায়ক", vacancy: 90 }, dme).status).toBe("needs_review");
  });
});

describe("unusable PDFs", () => {
  /** Minimal one-page PDF; PDF.js rebuilds the missing xref table. */
  const pdf = (stream: string) =>
    new TextEncoder().encode(
      `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n` +
        `3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj\n` +
        `4 0 obj<</Length ${stream.length}>>stream\n${stream}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF`,
    );
  it("flags a page without text as scanned, which means review", async () => {
    const c = await extractCircular(pdf("0 0 10 10 re f"));
    expect(c).toMatchObject({ textKind: "scanned", positions: [] });
    expect(evaluateJob({ title: "Driver", titleBn: null, vacancy: 1 }, c)).toMatchObject({ status: "needs_review", reason: "scanned_circular" });
  });
  it("treats a scanner's nonsense text layer as scanned", async () => {
    const c = await extractCircular(pdf(`BT /F 9 Tf 10 200 Td (${"qlFI ,rrR vT4 ;tfr ".repeat(60)}) Tj ET`));
    expect(c.textKind).toBe("scanned");
  });
  it("rejects malformed files", async () => {
    await expect(extractCircular(new TextEncoder().encode("<html>404 Not Found!</html>"))).rejects.toThrow();
  });
});
