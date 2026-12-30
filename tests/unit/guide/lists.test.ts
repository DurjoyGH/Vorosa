import { describe, expect, it } from "vitest";
import { extractDocuments } from "@/lib/application-guide/extract-documents";
import { extractNotes, extractSteps } from "@/lib/application-guide/extract-steps";
import { first, read } from "./helpers";

const kinds = (found: { value: string }[]) => found.map((f) => f.value);

describe("documents", () => {
  it("lists what the circular asks for at the viva", () => {
    expect(kinds(extractDocuments(first("dcfeni")))).toEqual(
      expect.arrayContaining(["education_certificates", "experience", "citizenship", "identity", "quota_freedom_fighter", "quota_other", "orphan", "viva_applicant_copy", "viva_admit_card", "computer_certificate"]),
    );
  });

  it("does not add a document the circular never mentions", () => {
    const found = kinds(extractDocuments(first("dcfeni")));
    expect(found).not.toContain("character");
    expect(found).not.toContain("driving_licence");
    expect(found).not.toContain("exam_photos");
  });

  it("keeps an either-or identity document apart from two separate ones", () => {
    const list = (line: string) => kinds(extractDocuments(read("মৌখিক পরীক্ষার সময় নিম্নোক্ত সনদপত্রের মূল কপি আনতে হবে;", line)));
    expect(list("৩) জাতীয় পরিচয়পত্র/ অনলাইন জন্ম নিবন্ধন সনদ;")).toContain("identity");
    expect(list("(ঘ) জাতীয় পরিচয়পত্র/জন্ম সনদ (প্রযোজ্য ক্ষেত্রে);")).toContain("identity");
    expect(list("(গ) জাতীয় পরিচরপত্র বা জন্ম সনদ;")).toContain("identity");
    expect(list("৩) জাতীয় পরিচয়পত্র এবং জন্ম নিবন্ধন সনদ;")).toEqual(expect.arrayContaining(["nid", "birth_certificate"]));
    expect(list("৩) জাতীয় পরিচয়পত্রের কপি;")).toEqual(expect.not.arrayContaining(["identity", "birth_certificate"]));
  });

  it("recognises other names for the papers and for printed photos", () => {
    const found = kinds(extractDocuments(read("উত্তীর্ণের পর মৌখিক পরীক্ষায় সময় প্রার্থীকে নিম্নোক্ত দলিলাদি দাখিল করতে হবে:", "(ক) Applicant's Copy ০২(দুই)টি রঙিন ছবি;", "(খ) নাগরিকত্ব মূল সনদপত্র;")));
    expect(found).toEqual(expect.arrayContaining(["exam_photos", "citizenship", "viva_applicant_copy"]));
  });

  it("reads the other damaged font, and keeps its either-or identity document", () => {
    const found = kinds(extractDocuments(read(
      "৪। রমৌত্ত্বখক পরীক্ষার সময় সকল সিেপদত্রর (ত্ত্বশক্ষাগত রযাগ্যতার সিে, জাতীয় পত্ত্বরচয়পত্র/জন্ম েনদ (প্রস াজয ক্ষেসে) রকাটা োবীর সমর্থ িদি",
      "মূল কত্ত্বপ প্রেশিি করদত হদব এবাং পূরণকৃত Application Form সহ সকল সিেপদত্রর সতূাত্ত্বয়ত ফদটাকত্ত্বপ োত্ত্বখল করদত হদব ।",
    )));
    expect(found).toEqual(expect.arrayContaining(["identity", "education_certificates", "viva_applicant_copy"]));
    expect(found).not.toContain("nid");
  });

  it("finds the list even when the viva is mentioned earlier for another reason", () => {
    const found = kinds(extractDocuments(read(
      "চাকরিরত প্রার্থীদের মৌখিক পরীক্ষার সময় অনাপত্তিপত্রের মূলকপি জমা দিতে হবে।", "সমমানের শিক্ষাগত যোগ্যতা গ্রহণযোগ্য হবে।", "http://acc.teletalk.com.bd ওয়েবসাইটে আবেদনপত্র পূরণ করবেন।",
      "মৌখিক পরীক্ষার সময় আবেদনকারীকে (১) সনদপত্র (২) মেয়র কর্তৃক প্রদত্ত নাগরিকত্ব সনদপত্র (৩) গেজেটেড", "কর্মকর্তা কর্তৃক প্রদত্ত চারিত্রিক সনদপত্র (৪) জাতীয় পরিচয়পত্র/জন্ম নিবন্ধনপত্রসহ মূলকপি আনতে হবে",
    )));
    expect(found).toEqual(expect.arrayContaining(["citizenship", "character", "identity", "employer_noc"]));
    // Mentioned only beside the first sentence, about something else.
    expect(found).not.toContain("education_certificates");
  });

  it("never lists viva documents outside the passage about the viva", () => {
    expect(kinds(extractDocuments(read("আবেদনকারীর জাতীয় পরিচয়পত্র অনুযায়ী নাম লিখতে হবে।", "নাগরিকত্ব সনদপত্র যাচাই করা হবে।")))).toEqual([]);
  });

  it("asks for the photo and signature only when the circular asks to upload them", () => {
    expect(kinds(extractDocuments(first("bbs")))).toEqual(expect.arrayContaining(["photo", "signature", "teletalk_mobile", "active_mobile", "applicant_copy", "user_id", "password", "admit_card"]));
    expect(kinds(extractDocuments(read("আবেদনপত্র ডাকযোগে পাঠাতে হবে।")))).toEqual([]);
  });

  it("reads a text layer with a damaged font", () => {
    const found = kinds(
      extractDocuments(
        read(
          "৬। বমৌশখক পরীক্ষার সময় আদবেদনর সাদে সাংশিষ্ট শনদনাক্ত সনে/কাগজপদত্রর মূলকশপ আবশশ্যকভাদব প্রেশিন করদত হদব :",
          "(ঘ) প্রােীর শনজ বজলার বপৌরসভা/ইউশনয়ন পশরষদের বচয়ারম্যান অেবা শসটি কদপিাদরশদনর ওয়াড ি কাউশন্সলদরর শনকট বেদক নাগশরকত্ব",
          "(চ) জন্মশনবন্ধন সনে ও জাতীয় পশরচয়পত্র (এনআইশড) এর মূলকশপ",
          "(ছ) শশক্ষাগত বযাগ্যতার সকল সনদের মূল কশপ প্রেশিন করদত হদব।",
        ),
      ),
    );
    expect(found).toEqual(expect.arrayContaining(["nid", "birth_certificate", "citizenship", "education_certificates"]));
  });
});

describe("steps", () => {
  it("follows the order of the application", () => {
    expect(kinds(extractSteps(first("dckushtia")))).toEqual([
      "open_site", "fill_form", "upload_images", "check_details", "preview", "submit", "applicant_copy", "first_sms", "second_sms", "payment_confirmed", "keep_credentials", "admit_card",
    ]);
  });
  it("shows only steps the circular describes", () => {
    expect(kinds(extractSteps(read("http://abc.teletalk.com.bd ওয়েবসাইটে আবেদনপত্র পূরণ করতে হবে।")))).toEqual(["open_site", "fill_form"]);
    expect(kinds(extractSteps(read("আবেদনপত্র ডাকযোগে পাঠাতে হবে।")))).toEqual([]);
  });
});

describe("warnings", () => {
  it("reads the rules about payment and corrections", () => {
    expect(kinds(extractNotes(first("dckushtia")))).toEqual(expect.arrayContaining(["unpaid_not_accepted", "no_change_after_payment", "reapply_before_payment", "non_refundable", "keep_mobile_on", "recover_by_sms", "helpline"]));
  });

  it.each([
    ["যারা আগে আবেদন করেছেন তাদের পুনরায় আবেদন করার প্রয়োজন নেই।", "reapply_before_payment"],
    ["একজন প্রার্থীর একাধিক পদে আবেদন করার প্রয়োজন নেই।", "one_post_only"],
    ["একজন প্রার্থী একাধিক পদে আবেদন করতে পারবেন। নিয়োগ চূড়ান্ত।", "one_post_only"],
    ["ফি জমাদানের পরে আবেদন সংশোধন করা যাবে।", "no_change_after_payment"],
  ])("does not reverse the meaning of: %s", (sentence, kind) => {
    expect(kinds(extractNotes(read(sentence)))).not.toContain(kind);
  });

  it("reads the one-post rule", () => {
    expect(kinds(extractNotes(read("একই প্রার্থী একাধিক পদে আবেদন করতে পারবেন না।")))).toContain("one_post_only");
    expect(kinds(extractNotes(read("একজন প্রার্থী কেবলমাত্র একটি পদেই আবেদন করতে পারবেন।")))).toContain("one_post_only");
  });
});
