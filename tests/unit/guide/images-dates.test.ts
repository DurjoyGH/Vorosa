import { describe, expect, it } from "vitest";
import { extractImageSpecs } from "@/lib/application-guide/extract-image-specs";
import { extractSchedule } from "@/lib/application-guide/extract-schedule";
import { first, read, second } from "./helpers";

const specs = (r: ReturnType<typeof read>) => {
  const s = extractImageSpecs(r);
  return [s.photoSize?.value, s.photoMaxKb?.value, s.signatureSize?.value, s.signatureMaxKb?.value];
};
const size = (width: number, height: number) => ({ width, height });

describe("photo and signature specifications", () => {
  it("keeps photo and signature apart whichever comes first", () => {
    expect(specs(first("dcfeni"))).toEqual([size(300, 300), undefined, size(300, 80), undefined]);
    expect(specs(first("dscc"))).toEqual([size(300, 300), 100, undefined, 60]);
  });

  it("uses the sizes the circular states, not the usual ones", () => {
    expect(specs(read("ছবি (দৈর্ঘ্য 400 x প্রস্থ 350 pixel) ও স্বাক্ষর (দৈর্ঘ্য 250 x প্রস্থ 90 pixel) Upload করবেন। ছবির সাইজ সর্বোচ্চ 200 KB ও স্বাক্ষরের সাইজ সর্বোচ্চ 50 KB"))).toEqual([
      size(400, 350), 200, size(250, 90), 50,
    ]);
  });

  it("returns nothing for a value it cannot read", () => {
    // 100KB was read as "১০০৫৮".
    expect(specs(first("dckushtia"))).toEqual([size(300, 300), undefined, size(300, 80), undefined]);
    expect(specs(read("ছবি (দৈর্ঘ্য ৩০০ x প্রস্থ ৩oo pixel) ও স্বাক্ষর (দৈর্ঘ্য 300 x প্রস্থ bo pixel)"))).toEqual([undefined, undefined, undefined, undefined]);
    expect(specs(second("dckushtia"))[0]).toEqual(size(300, 300));
  });

  it("drops the multiplication sign when it was read as a digit stuck to the first number", () => {
    expect(specs(read("ছবি (দৈর্ঘ্য ৩০০১প্রস্থ ৩০০ pixel) ও স্বাক্ষর (দৈর্ঘ্য 3003প্রেস্থ 80 pixel)"))).toEqual([size(300, 300), undefined, size(300, 80), undefined]);
  });

  it("reads the ways scans print or damage the sign between the numbers", () => {
    for (const between of ["১€প্রস্থ ", "১্রস্থ ", "৯ প্রস্থ ", "১ প্রস্থ ", ", প্রস্থ ", " X প্রস্থ ", "-প্রস্থ "]) {
      expect(specs(read(`স্বাক্ষর (দৈর্ঘ্য ৩০০${between}৮০ pixel) ও ছবি (দৈর্ঘ্য ৩০০${between}৩০০ pixel)`)), between).toEqual([size(300, 300), undefined, size(300, 80), undefined]);
    }
  });

  it("reads ৩০০ when it was taken for the Latin letters it looks like", () => {
    expect(specs(read("ছবি (দৈর্ঘ্য ৩০০ x প্রস্থ woo pixel) ও স্বাক্ষর (দৈর্ঘ্য woo, প্রস্থ ৮০ Pixel)"))).toEqual([size(300, 300), undefined, size(300, 80), undefined]);
  });

  it("reads damaged fonts", () => {
    expect(specs(read("তাঁর রশেন ছশব (দেঘ িে৩০০×প্রস্থ ৩০০ pixel) ও স্বাক্ষর (দেঘ িে৩০০×প্রস্থ ৮০ pixel) েোন", "কদর Upload করদবন। ছশবর সাইজ সদব িাচ্চ 100KB ও স্বাক্ষদরর সাইজ সদব িাচ্চ 60 KB হদত হদব।"))).toEqual([size(300, 300), 100, size(300, 80), 60]);
    expect(specs(read("তার bাZর (9দঘ 2f ৩০০ × \\ ৮০ pixel) ও রিঙন ছিব (9দঘ 2f ৩০০ × \\ ৩০০ pixel)", "Upload করেবন। ছিবর সাইজ সেব 2াn 100 KB ও bাZেরর সাইজ সেব 2াn 60 KB হেত হেব।"))).toEqual([size(300, 300), 100, size(300, 80), 60]);
  });

  it("does not guess which image a size belongs to", () => {
    expect(specs(read("সাইজ 300 x 300 pixel"))).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("reads the file format when one is named", () => {
    expect(extractImageSpecs(read("ছবি JPG ফরম্যাটে (300 x 300 pixel) Upload করবেন")).imageFormat?.value).toBe("JPG");
    expect(extractImageSpecs(first("dcfeni")).imageFormat).toBeNull();
  });
});

describe("application period", () => {
  const dates = (r: ReturnType<typeof read>) => {
    const s = extractSchedule(r);
    return [s.opensAt?.value, s.closesAt?.value];
  };
  it("reads numeric dates and month names", () => {
    expect(dates(first("dcfeni"))).toEqual(["2026-12-08T10:00:00+06:00", "2027-01-17T23:59:00+06:00"]);
    expect(dates(read("শুরুর তারিখ ও সময়: ১৫ ডিসেম্বর, ২০২৬ খ্রি.সকাল ১০:০০ টা।", "শেষ তারিখ ও সময়: ১০ জানুয়ারি,২০২৭ খ্রি. বিকাল ৫:০০ টা।"))).toEqual(["2026-12-15T10:00:00+06:00", "2027-01-10T17:00:00+06:00"]);
    expect(dates(first("bbs"))).toEqual(["2026-12-17T10:00:00+06:00", "2026-12-31T17:00:00+06:00"]);
  });
  it("stays silent when a digit was read as a letter, even if both readings agree on it", () => {
    // Both readings of this page give "do জানুয়ারি" for "১০ জানুয়ারি".
    expect(dates(first("dckushtia"))).toEqual([undefined, undefined]);
    expect(dates(second("dckushtia"))).toEqual([undefined, undefined]);
  });
  it("reads a text layer with a damaged font", () => {
    expect(dates(read("(i). Online-এ আেবদনপ7 পূরণ ও আেবদন িফ জমাদান GH : ২৪-১২-২০২৬ তািরখ বৃহJিতবার সকাল", "০৯.০০ টা।", "(ii). Online-এ আেবদনপ7 জমাদান শষ : ১৩-০১-২০২৭ তািরখ বুধবার িবকাল ৫.০০ টা।"))).toEqual([
      "2026-12-24T09:00:00+06:00", "2027-01-13T17:00:00+06:00",
    ]);
  });
  it("ignores dates that are not an application period", () => {
    expect(dates(read("২৩.০৭.২০২৪ তারিখের ১৪১ নং স্মারক", "বয়স ০১-১২-২০২৬ তারিখে ১৮ হতে ৩২ বছর"))).toEqual([undefined, undefined]);
  });
  it("rejects an impossible date", () => {
    expect(dates(read("শুরুর তারিখ ও সময়: ১০/১২/২০২৬ সকাল ১০:০০", "শেষ তারিখ ও সময়: ৩১/১৩/২০২৬ বিকাল ৫:০০"))[1]).toBeUndefined();
  });
});
