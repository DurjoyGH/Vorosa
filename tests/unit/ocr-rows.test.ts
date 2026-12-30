import { describe, expect, it } from "vitest";
import { scannedPositions } from "@/lib/ocr/positions";
import type { OcrCell, OcrPage } from "@/lib/types";

const cell = (text: string, extra: Partial<OcrCell> = {}): OcrCell[] => [
  { words: text.split(" ").filter(Boolean).map((t) => [t, 95]), second: text ? text.split(" ").map((t) => [t, 90]) : null, unread: 0, ...extra },
];
const row = (texts: string[], nearBottom = false) => ({ cells: texts.map((t) => cell(t)), nearBottom });
const HEAD = row(["ক্রমিক", "পদের নাম", "পদ সংখ্যা", "শিক্ষাগত যোগ্যতা"]);
const SSC = "কোনো স্বীকৃত বোর্ড হতে মাধ্যমিক স্কুল সার্টিফিকেট উত্তীর্ণ";
const page = (...rows: OcrPage["rows"]): OcrPage => ({ rows });

describe("posts read from scanned pages", () => {
  it("reads title, vacancy, requirement and its evidence", () => {
    const [post] = scannedPositions([page(HEAD, row(["১.", "। অফিস সহায়ক (গ্রেড-২০)", "০৬ (ছয়) টি", SSC]))]);
    expect(post).toMatchObject({ serial: 1, title: "অফিস সহায়ক", vacancy: 6, educationText: SSC });
    expect(post!.ocr).toMatchObject({ unread: 0, complete: true });
    expect(post!.ocr!.first).toHaveLength(SSC.split(" ").length);
    expect(post!.ocr!.second).toHaveLength(SSC.split(" ").length);
  });
  it("keeps a post whose serial number was misread", () => {
    const posts = scannedPositions([page(HEAD, row(["১", "নাজির", "১", SSC]), row(["২", "অফিস সহায়ক", "২", SSC]), row(["ও", "মালী পদ", "৩", SSC]))]);
    expect(posts.map((p) => [p.serial, p.title, p.vacancy])).toEqual([[1, "নাজির", 1], [2, "অফিস সহায়ক", 2], [3, "মালী পদ", 3]]);
  });
  it("keeps grade and pay only when they confirm each other", () => {
    const read = (pay: string) => scannedPositions([page(HEAD, row(["১", "নাজির", "১", pay, SSC]))])[0]!;
    expect(read("গ্রেড-১৬ ২১,৯০০-৫২,৯০০/-")).toMatchObject({ grade: 16, payMin: 21900, payMax: 52900 });
    expect(read("গ্রেড-১৬ ২১,৪০০-৫২,৯০০/-")).toMatchObject({ grade: null, payMin: null, payMax: null });
  });
  it("skips the header and the row of column numbers", () => {
    expect(scannedPositions([page(HEAD, row(["১", "২", "৩", "৪"]), row(["১", "নাজির", "১", SSC]))])).toHaveLength(1);
  });
  it("joins a row that continues on the next page", () => {
    const [post] = scannedPositions([page(HEAD, row(["১", "নাজির", "১", SSC], true)), page(row(["", "", "", "অথবা স্নাতক"]))]);
    expect(post!.educationText).toBe(`${SSC} অথবা স্নাতক`);
    expect(post!.ocr).toMatchObject({ complete: true });
  });
  it("marks a row at the page end as incomplete when its continuation cannot be ruled out", () => {
    const last = row(["১", "নাজির", "১", SSC], true);
    const complete = (...rest: (OcrPage | null)[]) => scannedPositions([page(HEAD, last), ...rest])[0]!.ocr!.complete;
    expect(complete(null)).toBe(false);
    expect(complete(page())).toBe(false);
    expect(complete(page(row(["ক", "কিছু", "", "অথবা স্নাতক"])))).toBe(false);
    expect(complete(page(row(["২", "অফিস সহায়ক", "২", SSC])))).toBe(true);
    expect(complete()).toBe(true);
  });
  it("reports missing evidence when one part of the requirement was read only once", () => {
    const parts = { cells: [cell("১"), cell("নাজির"), cell("১"), [cell(SSC)[0]!, { ...cell("অথবা স্নাতক")[0]!, second: null, unread: 0.4 }]], nearBottom: false };
    expect(scannedPositions([page(HEAD, parts)])[0]!.ocr).toMatchObject({ second: null, unread: 0.4 });
  });
});
