import { describe, expect, it } from "vitest";
import { classifyRequirement } from "@/lib/eligibility/classifier";

const status = (text: string) => classifyRequirement(text).status;
const level = (text: string) => classifyRequirement(text).minimumEducation;

describe("classifyRequirement", () => {
  it.each([
    ["কোন স্বীকৃত বোর্ড হইতে উচ্চ মাধ্যমিক সার্টিফিকেট বা সমমানের পরীক্ষায় উত্তীর্ণ", "hsc"],
    ["এইচ.এস.সি বা সমমান", "hsc"],
    ["Higher Secondary Certificate or equivalent", "hsc"],
    ["Must have passed H.S.C.", "hsc"],
    ["Intermediate pass", "hsc"],
    ["Class 12", "hsc"],
    ["মাধ্যমিক স্কুল সার্টিফিকেট (এসএসসি) বা সমমানের পরীক্ষায় উত্তীর্ণ", "ssc"],
    ["Secondary School Certificate", "ssc"],
    ["অষ্টম শ্রেণি বা সমমানের পরীক্ষায় উত্তীর্ণ", "class8"],
    ["জুনিয়র স্কুল সার্টিফিকেট বা সমমান", "class8"],
  ])("accepts %s", (text, expected) => {
    expect(status(text)).toBe("eligible");
    expect(level(text)).toBe(expected);
  });

  it.each([
    ["কোন স্বীকৃত বিশ্ববিদ্যালয় হইতে স্নাতক বা সমমানের ডিগ্রি", "bachelor"],
    ["স্নাতকোত্তর ডিগ্রি", "master"],
    ["Bachelor's degree in any discipline", "bachelor"],
    ["B.Sc. in Civil Engineering", "bachelor"],
    ["Master of Science", "master"],
    ["ডিপ্লোমা-ইন-ইঞ্জিনিয়ারিং", "diploma"],
    ["Diploma in Nursing", "diploma"],
  ])("rejects %s", (text, expected) => {
    expect(status(text)).toBe("not_eligible");
    expect(level(text)).toBe(expected);
  });

  it.each([
    "স্নাতক ডিগ্রি এবং এইচএসসি পরীক্ষায় দ্বিতীয় বিভাগ",
    "HSC passed with a 4 year diploma",
    "Bachelor degree; minimum second division in HSC and SSC",
  ])("never calls a post eligible when a higher qualification also appears: %s", (text) => {
    expect(status(text)).toBe("needs_review");
  });

  it.each(["", "কম্পিউটার চালনায় দক্ষতা", "xx ~~ 1234 ;;"])("asks for review without evidence: %s", (text) => {
    expect(status(text)).toBe("needs_review");
    expect(level(text)).toBeNull();
  });

  it("does not read M.Sc./B.Sc. as SSC, or HSC as SSC", () => {
    expect(level("এমএসসি")).toBe("master");
    expect(level("বিএসসি")).toBe("bachelor");
    expect(classifyRequirement("এইচএসসি").levels).toEqual(["hsc"]);
  });

  it("reports the highest accepted level when several are listed", () => {
    expect(level("এসএসসি ও এইচএসসি উত্তীর্ণ")).toBe("hsc");
  });

  // Real spellings produced by broken font maps in Alljobs circulars.
  it.each([
    ["বকান স্বীকৃত ববাড ি হইদত মাধ্যশমক স্কুল সাটি িশিদকট বা সমমাদনর", "ssc"],
    ["বকান স্বীকৃত ববাড ি হদত অন্যেনজুশনয়র স্কুল সাটি িশিদকট", "class8"],
    ["রবাড ি হইদত উচ্চ মাধ্যত্ত্বমক সাটি িত্ত্বফদকট বা সমমাদির", "hsc"],
    ["জুত্ত্বিয়র স্কুল সাটি িত্ত্বফদকট (রজএসত্ত্বস) বা অষ্টম রেত্ত্বণ", "class8"],
    ["উn মাoিমক সাa 2িফেকট অথবা সমমােনর", "hsc"],
  ])("understands garbled lower qualification: %s", (text, expected) => {
    expect(classifyRequirement(text)).toMatchObject({ status: "eligible", minimumEducation: expected });
  });
  it.each([
    "বকান স্বীকৃত শবশ্বশবদ্যালয় হদত শসশজশপএ-বত স্নাতদকাত্তর",
    "স্বীকৃত রকাি ত্ত্ববশ্বত্ত্ববদ্যালয় হইদত ত্ত্ববজ্ঞাদি স্নাতক ত্ত্বডগ্রী",
    "কােনা bীOত িবcিবdালয় হেত অefন িgতীয় িবভাগ iাতক বা",
  ])("understands garbled degree requirement: %s", (text) => {
    expect(status(text)).toBe("not_eligible");
  });

  it("records additional requirements", () => {
    expect(classifyRequirement("এইচএসসি; কম্পিউটার ব্যবহারে দক্ষতা; ট্রেড সনদ").additionalRequirements).toEqual(
      expect.arrayContaining(["computer", "trade_certificate"]),
    );
    expect(classifyRequirement("জেএসসি পাশ, হালকা ড্রাইভিং লাইসেন্স").additionalRequirements).toContain("driving_licence");
    expect(classifyRequirement("বিজ্ঞান বিভাগে উচ্চ মাধ্যমিক").additionalRequirements).toContain("science_group");
  });
});
