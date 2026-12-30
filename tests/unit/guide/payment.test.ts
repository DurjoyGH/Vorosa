import { describe, expect, it } from "vitest";
import { extractFees, extractPayWithin, extractSms } from "@/lib/application-guide/extract-payment";
import { first, read, second } from "./helpers";

const fees = (r: ReturnType<typeof read>) => extractFees(r).fees.map((f) => f.value);

describe("application fee", () => {
  it("reads fee, service charge and total for all posts, and the reduced fee", () => {
    expect(fees(second("dckushtia"))).toEqual([
      { group: "general", scope: "all", ranges: [], fee: 100, charge: 12, total: 112 },
      { group: "reduced", scope: "all", ranges: [], fee: 50, charge: 6, total: 56 },
    ]);
  });

  it("keeps the fee of each group of serial numbers", () => {
    expect(fees(first("dcfeni"))).toEqual([
      { group: "general", scope: "serial", ranges: [[1, 5]], fee: 100, charge: 12, total: 112 },
      { group: "general", scope: "serial", ranges: [[6, 7]], fee: 50, charge: 6, total: 56 },
      { group: "reduced", scope: "all", ranges: [], fee: 50, charge: 6, total: 56 },
    ]);
  });

  it("splits one sentence that states the fee of a grade range and of reduced-fee candidates", () => {
    expect(fees(first("brri")).slice(-2)).toEqual([
      { group: "general", scope: "grade", ranges: [[17, 20]], fee: 50, charge: 6, total: 56 },
      { group: "reduced", scope: "all", ranges: [], fee: 50, charge: 6, total: 56 },
    ]);
  });

  it("keeps serial ranges apart from the grades named after them", () => {
    // "Serial 15 to 17 and disadvantaged candidates of all grades": the word "grade" belongs to the second group.
    const { fees } = extractFees(first("bbs"));
    expect(fees.map((f) => [f.value.group, f.value.scope, f.value.ranges, f.value.total])).toEqual([["general", "serial", [[1, 14]], 112], ["general", "serial", [[15, 17]], 56], ["reduced", "all", [], 56]]);
  });

  it("does not take the reduced fee of numbered posts for their general fee", () => {
    for (const reading of [first("zpjph"), second("zpjph")]) {
      expect(extractFees(reading).fees.filter((f) => f.value.group === "general").map((f) => [f.value.ranges, f.value.total])).toEqual([[[[1, 1], [2, 2]], 112], [[[3, 3]], 56]]);
    }
  });

  it("rejects amounts that do not add up, which is how a misread digit shows", () => {
    const { fees: found, unclearPage } = extractFees(read("SMS করে সকল পদের জন্য পরীক্ষার ফি বাবদ ১০০/- (একশত) টাকা ও সার্ভিস চার্জ ১২/- টাকাসহ মোট ১৭২/- টাকা"));
    expect(found).toEqual([]);
    expect(unclearPage).toBe(1);
  });

  it("does not merge two fee groups when the total between them was lost", () => {
    const { fees: found, unclearPage } = extractFees(
      read("পরীক্ষার ফি বাবদ ১০ম গ্রেডের পদের জন্য ২০০/- টাকা, সার্ভিস চার্জ ২৩ টাকা, ১৩তম-১৬তম গ্রেডের পদের জন্য ১০০/- টাকা, সার্ভিস চার্জ ১২/- টাকাসহ মোট ১১২/- টাকা"),
    );
    expect(found).toEqual([]);
    expect(unclearPage).toBe(1);
  });

  it("accepts a circular that states only the total", () => {
    expect(fees(read("SMS করে ক্রমিক-১ ও ২ নং পদের জন্য পরীক্ষা ফি বাবদ অফেরতযোগ্য মোট ১১২/- (একশত বারো) টাকা, ক্রমিক-৩ নং পদের জন্য পরীক্ষার ফি বাবদ অফেরতযোগ্য মোট ৫৬/- টাকা"))).toEqual([
      { group: "general", scope: "serial", ranges: [[1, 1], [2, 2]], fee: null, charge: null, total: 112 },
      { group: "general", scope: "serial", ranges: [[3, 3]], fee: null, charge: null, total: 56 },
    ]);
  });

  it("reads fees from a text layer with a damaged Bengali font", () => {
    expect(
      fees(
        read(
          "paid mobile নম্বদরর মাধ্যদম ০২ (দুই) টি SMS কদর পরীক্ষার শি বাবে দননয়াগ দবজ্ঞদিনত বদণ িতছনক ক্রশমক নং ১",
          "ক্রশমদকর জন্য পরীক্ষার শি বাবে ১৫০/- (একশত পঞ্চাশ) টাকা ও মটদিটনকর সাশভিস চাজি ১৮/- টাকাসহ বমাট ১৬৮/- (একশত",
          "আটষদি) টাকা; ক্রশমক নং ২ মথনক ৪ নাং ক্রশমদকর জন্য পরীক্ষার শি বাবে ১০০/- (একশত) টাকা ও মটদিটনকর সাশভিস চাজি",
          "১২/- টাকাসহ বমাট ১১২/- (একশত বাদরা) টাকা এবাং ক্রশমক নাং ৫ এর জন্য পরীক্ষার শি বাবে ৫০/- (পঞ্চাশ) টাকা ও মটদিটনকর",
          "সাশভিস চাজি ৬/- টাকাসহ বমাট ৫৬/- (ছাপান্ন) টাকা অনশিক ৭২ (বাহাত্তর) ঘণ্টার মদধ্য জমা শেদবন।",
        ),
      ),
    ).toEqual([
      { group: "general", scope: "serial", ranges: [[1, 1]], fee: 150, charge: 18, total: 168 },
      { group: "general", scope: "serial", ranges: [[2, 4]], fee: 100, charge: 12, total: 112 },
      { group: "general", scope: "serial", ranges: [[5, 5]], fee: 50, charge: 6, total: 56 },
    ]);
  });

  it("finds no fee where the circular states none", () => {
    expect(extractFees(read("আবেদনকারীর বয়স ১৮ হতে ৩২ বছর। মোট ১১২ টি পদ।"))).toEqual({ fees: [], unclearPage: null });
  });
});

describe("payment by SMS", () => {
  it.each([["dckushtia", "DCKUSHTIA"], ["dcfeni", "DCFENI"], ["brri", "BRRI"], ["bbs", "BBS"], ["dscc", "DSCC"]])("reads the job code and number of %s", (name, code) => {
    expect(extractSms(first(name))?.value).toEqual({ code, number: "16222" });
  });

  it("reports the page of the instruction", () => {
    expect(extractSms(first("dcfeni"))?.page).toBe(4);
  });

  it("rejects codes that differ between the two messages", () => {
    expect(extractSms(read("প্রথম SMS: DCNARAIL <space> User ID লিখে send করতে হবে 16222 নম্বরে", "দ্বিতীয় SMS: DCNARALIL Yes PIN লিখে send করতে হবে 16222 নম্বরে"))).toBeNull();
  });

  it("does not take the recovery message for the payment message", () => {
    expect(extractSms(read("User ID জানা থাকলে GSB<space>Help<space>User<space>User ID & Send to 16222."))).toBeNull();
  });

  it("does not assume SMS payment for a circular that never describes it", () => {
    expect(extractSms(read("আবেদন ফি বাবদ ২০০ টাকার পে-অর্ডার সংযুক্ত করতে হবে।"))).toBeNull();
  });

  it("does not accept different destination numbers", () => {
    expect(extractSms(read("GSB<space>User ID লিখে send করতে হবে 16222 নম্বরে", "GSB<space>Yes<space>PIN লিখে send করতে হবে 16322 নম্বরে"))).toBeNull();
  });
});

describe("time allowed for payment", () => {
  it("reads the hours", () => {
    expect(extractPayWithin(first("dckushtia"))?.value).toBe(72);
  });
  it("returns nothing when the circular contradicts itself", () => {
    expect(extractPayWithin(read("ফি ৭২ (বাহাত্তর) ঘণ্টার মধ্যে জমা দিবেন", "ফি অনধিক ৪৮ ঘণ্টার মধ্যে জমা দিবেন"))).toBeNull();
  });
});
