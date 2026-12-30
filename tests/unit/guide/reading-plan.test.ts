import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { buildGuide } from "@/lib/application-guide/extract-guide";
import { nextReading, READINGS } from "@/lib/application-guide/read-circular";
import { readPdfText } from "@/lib/application-guide/text-layer";
import type { InstructionPage, ReadLine } from "@/lib/application-guide/types";
import { fixture } from "./helpers";

const plain: ReadLine[] = [["নিয়োগ বিজ্ঞপ্তি", 95]];
const howTo: ReadLine[] = [["Applicant's Copy ও User ID", 95]];

describe("which page of a scan to read next", () => {
  const at = (pages: ReadLine[][][], count: number | null) => nextReading(pages.map((readings, i): InstructionPage => ({ page: i + 1, readings })), count, []);
  it("reads every page once, then only pages with instructions again", () => {
    expect(at([], null)).toEqual({ page: 1, reading: 0 });
    expect(at([[plain]], 3)).toEqual({ page: 2, reading: 0 });
    expect(at([[plain], [howTo], [howTo]], 3)).toEqual({ page: 2, reading: 1 });
    expect(at([[plain], [howTo, howTo], [howTo]], 3)).toEqual({ page: 3, reading: 1 });
  });
  it("stops at once when a scan holds no instructions", () => {
    expect(at([[plain], [plain]], 2)).toBeNull();
  });
  it("reads again while something important is open, up to a limit", () => {
    expect(at([[howTo, howTo]], 1)).toEqual({ page: 1, reading: 2 });
    expect(at([Array(READINGS).fill(howTo)], 1)).toBeNull();
  });
  it("does not read again when everything important is confirmed", () => {
    // The first page of this circular was read once; its two readings already agree on all facts.
    const pages = fixture("zpjph").map((p) => ({ ...p, page: p.page, readings: p.readings.slice(0, 2) }));
    const open = buildGuide(pages, "ocr", [], new Date());
    expect([open.photoSize?.state, open.signatureSize?.state, open.sms?.state, open.feesComplete]).toEqual(["verified", "verified", "verified", true]);
    expect(nextReading(pages, pages.length, [])).toBeNull();
  });
});

describe("the text layer of real circulars", () => {
  const guide = async (name: string) => buildGuide(await readPdfText(new Uint8Array(await readFile(`tests/fixtures/circular-${name}.pdf`))), "text", [], new Date());
  it("reads instructions in spite of the damaged Bengali font", async () => {
    const g = await guide("gsb");
    expect(g).toMatchObject({
      method: "text", confidence: null, sms: { value: { code: "GSB", number: "16222" }, page: 3 }, closesAt: { value: "2027-01-06T17:00:00+06:00" },
      photoSize: { value: { width: 300, height: 300 } }, photoMaxKb: { value: 100 }, signatureSize: { value: { width: 300, height: 80 } }, signatureMaxKb: { value: 60 }, payWithinHours: { value: 72 },
    });
    expect(g.fees.map((f) => [f.value?.group, f.value?.ranges, f.value?.total])).toEqual([["general", [[1, 8]], 112], ["general", [[9, 21]], 56], ["reduced", [], 56]]);
  });
  it("reads text that is printed twice to look bold only once", async () => {
    const pages = await readPdfText(new Uint8Array(await readFile("tests/fixtures/circular-dcsylhet.pdf")));
    const text = pages.flatMap((p) => p.readings[0]!.map(([t]) => t)).join("\n");
    expect(text).toContain("২৪-১২-২০২৬");
    expect(text).not.toContain("২৪২৪");
    expect(buildGuide(pages, "text", [], new Date())).toMatchObject({ sms: { value: { code: "DCSYLHET" } }, feesComplete: true });
  });
});
