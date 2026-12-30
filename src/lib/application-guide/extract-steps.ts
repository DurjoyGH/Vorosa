import { FIRST_SMS, SECOND_SMS } from "./extract-payment";
import { findStatements, type TextRule } from "./match-text";
import type { Reading } from "./reading";
import type { Finding, NoteKind, StepKind } from "./types";

/** In the order an applicant meets them; each needs its own evidence in the circular. */
const STEPS: TextRule<StepKind>[] = [
  { kind: "open_site", pattern: /(?<!alljobs)\.teletalk\.com.{0,40}(?:ওয়েবসাইট|website)|ওয়েবসাইটে.{0,60}আবেদনপত্র পূরণ/i, damaged: ["ওয়েবসাইটে আবেদনপত্র পূরণ"] },
  { kind: "fill_form", pattern: /আবেদনপত্র (?:যথাযথভাবে )?পূরণ|application form/i, damaged: ["আবেদনপত্র পূরণ"] },
  { kind: "upload_images", pattern: /upload/i },
  { kind: "check_details", pattern: /তথ্যের সঠিকতা/, damaged: ["সকল তথ্যের সঠিকতা"] },
  { kind: "preview", pattern: /preview/i },
  { kind: "submit", pattern: /submit/i },
  { kind: "applicant_copy", pattern: /applicant'?s?\s*(?:copy|কপি)/i },
  { kind: "first_sms", pattern: new RegExp(FIRST_SMS.source) },
  { kind: "second_sms", pattern: new RegExp(SECOND_SMS.source) },
  { kind: "payment_confirmed", pattern: /completed\s*success/i },
  { kind: "keep_credentials", pattern: /SMS.{0,45}user\s*id.{0,16}password/i },
  { kind: "admit_card", pattern: /প্রবেশপত্র.{0,120}(?:download|ডাউনলোড|print|প্রিন্ট|ওয়েবসাইট)/i, damaged: ["প্রবেশপত্র প্রাপ্তির বিষয়টি"] },
];

export const extractSteps = (reading: Reading): Finding<StepKind>[] => findStatements(reading, STEPS);

/** Whole claims, not keywords: "may apply again" and "need not apply again" share every keyword. */
const NOTES: TextRule<NoteKind>[] = [
  { kind: "unpaid_not_accepted", pattern: /জমা না (?:দেও?য়া|করা) পর্যন্ত.{0,60}গৃহীত হ[ইই]?বে না/, damaged: ["কোন অবস্থাতেই গৃহীত"] },
  { kind: "no_change_after_payment", pattern: /ফি জমা ?দানের পরে?.{0,30}(?:পরিবর্তন|পরিমার্জন).{0,60}(?:থাকবে না|গ্রহণযোগ্য (?:নয়|হবে না)|করা যাবে না)/ },
  { kind: "reapply_before_payment", pattern: /পুনরায়(?: \(?web-?এ\)?)? আবেদন করতে পারবেন/i },
  { kind: "one_post_only", pattern: /একাধিক পদে(?:র জন্য)? আবেদন (?:করতে|করিতে) পার(?:বেন|িবেন|বে) না(?![\u0980-\u09ff])|একাধিক পদে আবেদন করলে.{0,40}বাতিল|(?:শুধু|শুধুমাত্র|কেবলমাত্র|কেবল) (?:একটি|১টি|1টি) পদে(?:ই|র)?.{0,20}আবেদন/ },
  { kind: "non_refundable", pattern: /অফেরতযোগ্য/, damaged: ["অফেরতযোগ্য"] },
  { kind: "keep_mobile_on", pattern: /সার্বক্ষণিক সচল/, damaged: ["সার্বক্ষণিক সচল রাখা"] },
  { kind: "admit_card_notice", pattern: /প্রবেশপত্র প্রাপ্তির বিষয়টি/, damaged: ["প্রবেশপত্র প্রাপ্তির বিষয়টি"] },
  { kind: "recover_by_sms", pattern: /(?<![A-Za-z<])[A-Z][A-Z0-9]{1,24}[\s<>[\]()_-]*(?:space)?[\s<>[\]()_-]*help[\s<>[\]()_-]*(?:space)?[\s<>[\]()_-]*(?:user|p\s?i\s?n)/i },
  { kind: "apply_early", pattern: /অপেক্ষা না করে|অপেক্ষা না করিয়া/ },
  { kind: "false_information", pattern: /(?:অসত্য|মিথ্যা|ভুয়া).{0,40}প্রমাণিত.{0,220}বাতিল/ },
  { kind: "helpline", pattern: /(?<!\d)121(?!\d).{0,24}(?:কল|নম্বর|ফোন|অথবা|call)|alljobs\.query@teletalk/i },
];

export const extractNotes = (reading: Reading): Finding<NoteKind>[] => findStatements(reading, NOTES);
