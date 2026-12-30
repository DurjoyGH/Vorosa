import type { DocumentKind, GuideState, NoteKind, StepKind } from "./types";
import type { GuideSection } from "./validate-guide";

/*
 * What visitors read. The wording is written by hand; the circular only decides which entries
 * appear. Damaged fonts and OCR errors therefore never reach the page.
 */

export type Stage = "before" | "during" | "after" | "viva";

export const STAGES: { id: Stage; title: string; when: string }[] = [
  { id: "before", title: "আবেদন শুরুর আগে", when: "ফরম খোলার আগেই হাতের কাছে রাখুন" },
  { id: "during", title: "অনলাইন ফরম পূরণের সময়", when: "ফরমের ভেতরে দিতে হবে" },
  { id: "after", title: "ফরম জমা দেওয়ার পর", when: "নিয়োগ শেষ না হওয়া পর্যন্ত যত্ন করে রাখুন" },
  { id: "viva", title: "পরীক্ষা ও মৌখিক পরীক্ষার সময়", when: "এখন জমা দিতে হবে না, পরে লাগবে" },
];

export interface DocumentText {
  stage: Stage;
  label: string;
  purpose: string;
  /** Who needs it, when it is not for everyone. */
  only?: string;
}

export const DOCUMENTS: Record<DocumentKind, DocumentText> = {
  photo: { stage: "before", label: "রঙিন ছবির স্ক্যান কপি", purpose: "ফরমে upload করতে হবে। মাপ নিচে দেওয়া আছে।" },
  signature: { stage: "before", label: "স্বাক্ষরের স্ক্যান কপি", purpose: "সাদা কাগজে সই করে স্ক্যান করুন। ফরমে upload করতে হবে।" },
  active_mobile: { stage: "before", label: "সব সময় চালু থাকে এমন মোবাইল নম্বর", purpose: "পরীক্ষার খবর ও প্রবেশপত্রের SMS এই নম্বরে আসবে।" },
  teletalk_mobile: { stage: "before", label: "টেলিটক প্রি-পেইড মোবাইল নম্বর", purpose: "এই সংযোগ থেকে SMS করে আবেদন ফি দিতে হয়।" },
  employer_permission: { stage: "before", label: "কর্তৃপক্ষের অনুমতি", purpose: "আবেদন করার আগে নিজের অফিসের অনুমতি নিতে হবে।", only: "যাঁরা এখন চাকরি করছেন" },
  form_details: { stage: "during", label: "ফরমের সব ঘরের সঠিক তথ্য", purpose: "এই তথ্যই পরের সব ধাপে ব্যবহার হবে। সনদ দেখে লিখুন।" },
  highest_education: { stage: "during", label: "সর্বশেষ শিক্ষাগত যোগ্যতার তথ্য", purpose: "ফরমে আপনার সর্বশেষ যোগ্যতা উল্লেখ করতে বলা হয়েছে।" },
  quota_choice: { stage: "during", label: "কোটার তথ্য", purpose: "কোটায় আবেদন করলে ফরমেই তা উল্লেখ করতে হবে।", only: "যাঁরা কোটায় আবেদন করবেন" },
  declaration: { stage: "during", label: "ঘোষণা (Declaration)", purpose: "দেওয়া তথ্য সত্য, ফরমে এই ঘোষণায় সম্মতি দিতে হবে।" },
  applicant_copy: { stage: "after", label: "Applicant's Copy", purpose: "আবেদনের প্রমাণ। ডাউনলোড করে প্রিন্ট দিন, পরে আবার লাগবে।" },
  user_id: { stage: "after", label: "User ID", purpose: "Applicant's Copy-তে লেখা থাকে। ফি দিতে ও প্রবেশপত্র নামাতে লাগে।" },
  password: { stage: "after", label: "Password", purpose: "ফি জমার পর SMS-এ আসে। প্রবেশপত্র নামাতে লাগে।" },
  admit_card: { stage: "after", label: "প্রবেশপত্র (Admit Card)", purpose: "পরীক্ষার আগে ডাউনলোড করে প্রিন্ট করতে হবে। SMS পেলে নামাবেন।" },
  education_certificates: { stage: "viva", label: "শিক্ষাগত যোগ্যতার সনদ", purpose: "ফরমে লেখা যোগ্যতা যাচাই করতে।" },
  identity: { stage: "viva", label: "জাতীয় পরিচয়পত্র অথবা জন্ম নিবন্ধন সনদ", purpose: "পরিচয় ও বয়স যাচাই করতে। যেকোনো একটি।" },
  nid: { stage: "viva", label: "জাতীয় পরিচয়পত্র", purpose: "পরিচয় যাচাই করতে।" },
  birth_certificate: { stage: "viva", label: "জন্ম নিবন্ধন সনদ", purpose: "বয়স যাচাই করতে।" },
  citizenship: { stage: "viva", label: "নাগরিকত্ব সনদ", purpose: "স্থায়ী ঠিকানা যাচাই করতে। কার কাছ থেকে নিতে হবে, বিজ্ঞপ্তিতে লেখা আছে।" },
  character: { stage: "viva", label: "চারিত্রিক সনদ", purpose: "কার কাছ থেকে নিতে হবে, বিজ্ঞপ্তিতে লেখা আছে।" },
  attested_copies: { stage: "viva", label: "সনদের সত্যায়িত ফটোকপি", purpose: "মূল সনদ দেখিয়ে ফটোকপি জমা দিতে হয়। কত সেট লাগবে, বিজ্ঞপ্তিতে দেখুন।" },
  exam_photos: { stage: "viva", label: "ছাপানো ছবি", purpose: "কত কপি ও কী মাপের, বিজ্ঞপ্তিতে দেখুন।" },
  viva_applicant_copy: { stage: "viva", label: "Applicant's Copy-র প্রিন্ট", purpose: "আবেদনের প্রমাণ হিসেবে সঙ্গে নিতে হবে।" },
  viva_admit_card: { stage: "viva", label: "প্রবেশপত্রের প্রিন্ট", purpose: "পরীক্ষায় অংশ নেওয়ার প্রমাণ।" },
  experience: { stage: "viva", label: "অভিজ্ঞতার সনদ", purpose: "কাজের অভিজ্ঞতার প্রমাণ।", only: "যে পদে অভিজ্ঞতা চাওয়া হয়েছে" },
  computer_certificate: { stage: "viva", label: "কম্পিউটার প্রশিক্ষণের সনদ", purpose: "কম্পিউটার দক্ষতার প্রমাণ।", only: "যে পদে কম্পিউটার দক্ষতা চাওয়া হয়েছে" },
  driving_licence: { stage: "viva", label: "ড্রাইভিং লাইসেন্স", purpose: "বৈধ লাইসেন্সের প্রমাণ।", only: "গাড়িচালক পদের প্রার্থী" },
  employer_noc: { stage: "viva", label: "কর্তৃপক্ষের অনাপত্তি বা অনুমতিপত্র", purpose: "নিজের অফিস আপত্তি করছে না, তার প্রমাণ।", only: "যাঁরা এখন চাকরি করছেন" },
  quota_freedom_fighter: { stage: "viva", label: "মুক্তিযোদ্ধা কোটার প্রমাণপত্র", purpose: "কোটার দাবি যাচাই করতে।", only: "মুক্তিযোদ্ধা কোটার প্রার্থী" },
  quota_other: { stage: "viva", label: "অন্য কোটার প্রমাণপত্র", purpose: "প্রতিবন্ধী, ক্ষুদ্র নৃ-গোষ্ঠী বা তৃতীয় লিঙ্গের প্রার্থীদের জন্য।", only: "সংশ্লিষ্ট কোটার প্রার্থী" },
  orphan: { stage: "viva", label: "এতিমখানার নিবাসী হওয়ার প্রমাণপত্র", purpose: "কোটার দাবি যাচাই করতে।", only: "এতিম কোটার প্রার্থী" },
};

export const STEPS: Record<StepKind, { title: string; body: string; warning?: string }> = {
  open_site: { title: "আবেদনের ওয়েবসাইট খুলুন", body: "ঠিকানাটি মিলিয়ে নিন। এরপর তালিকা থেকে আপনার পদটি বেছে নিন।" },
  fill_form: { title: "ফরম পূরণ করুন", body: "নাম, জন্মতারিখ ও শিক্ষার তথ্য সনদ দেখে লিখুন। ঠিকানা ও মোবাইল নম্বর নির্ভুল দিন।" },
  upload_images: { title: "ছবি ও স্বাক্ষর দিন", body: "স্ক্যান করা ছবি ও স্বাক্ষর নির্ধারিত জায়গায় upload করুন।" },
  check_details: { title: "সব তথ্য আবার মিলিয়ে দেখুন", body: "ফরমের তথ্য পরের সব ধাপে ব্যবহার হবে। বানান, তারিখ ও নম্বর একবার করে মেলান।" },
  preview: { title: "Preview দেখুন", body: "জমা দেওয়ার আগে পুরো ফরম, ছবি ও স্বাক্ষর একসঙ্গে দেখে নিন।" },
  submit: { title: "ফরম Submit করুন", body: "সব ঠিক থাকলে জমা দিন।", warning: "এখানেই আবেদন শেষ নয়। ফি জমা দেওয়া বাকি।" },
  applicant_copy: { title: "Applicant's Copy নামিয়ে রাখুন", body: "এতে আপনার ছবি, স্বাক্ষর ও User ID থাকে। PDF রেখে দিন এবং প্রিন্ট করুন।" },
  first_sms: { title: "প্রথম SMS পাঠান", body: "ফিরতি SMS-এ ফির পরিমাণ ও একটি PIN আসবে।" },
  second_sms: { title: "দ্বিতীয় SMS পাঠিয়ে ফি দিন", body: "ফিরতি SMS-এ পাওয়া PIN দিয়ে ফি জমা নিশ্চিত করুন।" },
  payment_confirmed: { title: "ফি জমার নিশ্চিতকরণ SMS দেখুন", body: "“payment completed successfully” লেখা SMS এলে বুঝবেন ফি জমা হয়েছে।", warning: "এই SMS না পেলে ফি জমা হয়েছে ধরে নেবেন না।" },
  keep_credentials: { title: "User ID ও Password লিখে রাখুন", body: "প্রবেশপত্র নামাতে দুটিই লাগবে। SMS মুছে ফেলবেন না এবং কাউকে দেবেন না।" },
  admit_card: { title: "প্রবেশপত্র নামান", body: "SMS এলে User ID ও Password দিয়ে প্রবেশপত্র ডাউনলোড করে প্রিন্ট করুন।" },
};

export const NOTES: Record<NoteKind, string> = {
  unpaid_not_accepted: "ফি জমা না দেওয়া পর্যন্ত আবেদন গৃহীত হবে না।",
  no_change_after_payment: "ফি জমার পর আবেদনের কোনো তথ্য আর বদলানো যাবে না।",
  reapply_before_payment: "Applicant's Copy-তে ভুল পেলে ফি দেবেন না। ফি দেওয়ার আগে নতুন করে আবেদন করা যায়।",
  one_post_only: "একজন প্রার্থী একটির বেশি পদে আবেদন করতে পারবেন না।",
  non_refundable: "জমা দেওয়া ফি ফেরত পাওয়া যাবে না।",
  keep_mobile_on: "ফরমে দেওয়া মোবাইল নম্বরটি সব সময় চালু রাখুন।",
  admit_card_notice: "প্রবেশপত্রের খবর ওয়েবসাইটে ও SMS-এ জানানো হবে।",
  recover_by_sms: "User ID বা PIN হারালে টেলিটক নম্বর থেকে SMS করে ফিরে পাওয়া যায়। নিয়ম বিজ্ঞপ্তিতে আছে।",
  apply_early: "শেষ দিনের জন্য অপেক্ষা না করে হাতে সময় রেখে আবেদন করুন।",
  false_information: "ভুল বা মিথ্যা তথ্য ধরা পড়লে আবেদন বা নিয়োগ বাতিল হতে পারে।",
  helpline: "আবেদনে সমস্যা হলে টেলিটকের সহায়তা নেওয়া যায়। যোগাযোগের ঠিকানা বিজ্ঞপ্তিতে আছে।",
};

export const GUIDE_STATE: Record<GuideState, { label: string; explanation: string }> = {
  verified: { label: "যাচাই করা", explanation: "ফি, SMS কোড, ছবির মাপ ও শেষ তারিখ বিজ্ঞপ্তির সঙ্গে মিলিয়ে নিশ্চিত হওয়া গেছে।" },
  partially_verified: { label: "আংশিক যাচাই করা", explanation: "কিছু তথ্য নিশ্চিত হওয়া যায়নি। সেগুলো এখানে দেখানো হয়নি, মূল বিজ্ঞপ্তিতে দেখে নিন।" },
  needs_review: { label: "যাচাই করা যায়নি", explanation: "এই বিজ্ঞপ্তি থেকে আবেদনের নিয়ম নির্ভরযোগ্যভাবে পড়া যায়নি।" },
};

export const SECTION: Record<GuideSection, string> = {
  dates: "বিজ্ঞপ্তিতে লেখা শেষ তারিখ", photo: "ছবির মাপ বা সাইজ", signature: "স্বাক্ষরের মাপ বা সাইজ", fee: "এই পদের আবেদন ফি", sms: "ফি জমার SMS কোড", steps: "আবেদনের কিছু ধাপ", documents: "মৌখিক পরীক্ষার কাগজপত্রের পুরো তালিকা",
};

export const DISCLAIMER = "এই গাইডটি মূল নিয়োগ বিজ্ঞপ্তি থেকে তৈরি করা হয়েছে। আবেদন করার আগে অবশ্যই মূল বিজ্ঞপ্তি ও সংশ্লিষ্ট অফিসিয়াল ওয়েবসাইটের নির্দেশনা যাচাই করুন।";
