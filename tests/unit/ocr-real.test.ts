import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { extractFees, extractSms } from "@/lib/application-guide/extract-payment";
import { createInstructionReader } from "@/lib/application-guide/read-circular";
import { toReading } from "@/lib/application-guide/reading";
import { evaluateJob } from "@/lib/eligibility/evaluate";
import { extractCircular } from "@/lib/extractors/pdf-extractor";
import { scannedPositions } from "@/lib/ocr/positions";
import { createScanReader } from "@/lib/ocr/scan-reader";
import type { CircularPosition, OcrPage } from "@/lib/types";

/** Runs the real OCR engine on a real scanned circular. */
describe("a real scanned circular", () => {
  let positions: CircularPosition[];
  let bytes: Uint8Array;
  beforeAll(async () => {
    bytes = new Uint8Array(await readFile("tests/fixtures/scan-sbc.pdf"));
    const reader = await createScanReader();
    const pages: (OcrPage | null)[] = [];
    await reader.read(bytes.slice(), 0, async (page) => void pages.push(page), () => false);
    await reader.close();
    positions = scannedPositions(pages);
  }, 90_000);
  const judge = (titleBn: string, vacancy: number) => evaluateJob({ title: "", titleBn, vacancy }, { textKind: "scanned", positions, ocrDone: true });

  it("has no usable text of its own", async () => {
    expect(await extractCircular(bytes.slice())).toMatchObject({ textKind: "scanned", positions: [] });
  });
  it("reads each post's own requirement, vacancy and pay", () => {
    expect(judge("অফিস সহকারী কাম-কম্পিউটার মুদ্রাক্ষরিক", 122)).toMatchObject({ status: "eligible", minimumEducation: "hsc", position: { payMin: 21900, grade: 16 } });
    expect(judge("গাড়িচালক (ড্রাইভার)", 12)).toMatchObject({ status: "eligible", minimumEducation: "class8" });
  });
  it("does not accept a post that is not in the scan, or a different vacancy", () => {
    expect(judge("সহকারী প্রকৌশলী", 12).status).toBe("needs_review");
    expect(judge("গাড়িচালক (ড্রাইভার)", 13).status).toBe("needs_review");
  });
  it("stops between cells when time is up", async () => {
    const reader = await createScanReader();
    const pages: unknown[] = [];
    let checks = 0;
    await reader.read(bytes.slice(), 0, async (page) => void pages.push(page), () => checks++ > 3);
    await reader.close();
    expect(pages).toEqual([]);
  }, 60_000);
  it("reads payment instructions the same way at two page sizes", async () => {
    const reader = await createInstructionReader();
    const readings = await reader.open(bytes.slice(), async (scan) => [await scan.read(2, 0), await scan.read(2, 1)]);
    await reader.close();
    for (const lines of readings) {
      const reading = toReading([{ page: 2, readings: [lines] }], 0);
      expect(extractSms(reading)).toMatchObject({ value: { code: "SBC", number: "16222" }, page: 2 });
      expect(extractFees(reading).fees.map((f) => [f.value.group, f.value.ranges, f.value.total])).toEqual(expect.arrayContaining([["general", [[3, 3]], 56], ["reduced", [], 56]]));
    }
  }, 90_000);
});
