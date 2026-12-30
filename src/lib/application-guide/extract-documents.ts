import { findStatements, mentionsDamaged, type TextRule } from "./match-text";
import type { Reading } from "./reading";
import type { DocumentKind, Finding } from "./types";

/** Needed for the online application, or produced by it. Looked for in the whole text. */
const ONLINE: TextRule<DocumentKind>[] = [
  { kind: "photo", pattern: /(?:ছবি|ছশব|ছত্ত্বব|ছিব|photo).{0,160}upload/i },
  { kind: "signature", pattern: /(?:স্বাক্ষর|bাZর|signature).{0,160}upload/i },
  { kind: "active_mobile", pattern: /সার্বক্ষণিক সচল/, damaged: ["সার্বক্ষণিক সচল রাখা"] },
  { kind: "teletalk_mobile", pattern: /teletalk\s*pre-?\s*paid|টেলিটক প্রি-?\s*পেইড/i },
  { kind: "employer_permission", pattern: /(?:কর্তৃপক্ষের|কর্তৃপক্ষ কর্তৃক) অনুমতি(?:ক্রমে| গ্রহণপূর্বক| নিয়ে).{0,60}আবেদন/ },
  { kind: "form_details", pattern: /আবেদনপত্রের সকল অংশ পূরণ/, damaged: ["আবেদনপত্রের সকল অংশ পূরণ"] },
  { kind: "highest_education", pattern: /সর্বশেষ\)?\s*(?:অর্জিত )?শিক্ষাগত যোগ্যতা.{0,50}(?:উল্লেখ)|শিক্ষাগত যোগ্যতা \(সর্বশেষ\) আবেদনপত্রে/ },
  { kind: "quota_choice", pattern: /কোটায় আবেদন.{0,40}আবেদনপত্রে.{0,30}উল্লেখ|আবেদনপত্রে.{0,20}কোটা.{0,20}উল্লেখ/ },
  { kind: "declaration", pattern: /ডিক্লারেশন|declaration/i, damaged: ["ডিক্লারেশন অংশে"] },
  { kind: "applicant_copy", pattern: /applicant'?s?\s*(?:copy|কপি)/i },
  { kind: "user_id", pattern: /user\s*id/i },
  { kind: "password", pattern: /password/i },
  { kind: "admit_card", pattern: /প্রবেশপত্র|admit card/i, damaged: ["প্রবেশপত্র প্রাপ্তির বিষয়টি"] },
];

/** Looked for only in the passage that says what to bring to the viva. */
const VIVA: TextRule<DocumentKind>[] = [
  { kind: "education_certificates", pattern: /শিক্ষাগত যোগ্যতা/, damaged: ["শিক্ষাগত যোগ্যতা"] },
  { kind: "citizenship", pattern: /নাগরিকত্ব|নাগরিক(?:ত্‌)? সনদ/, damaged: ["নাগরিকত্ব"] },
  { kind: "character", pattern: /চারিত্রিক/, damaged: ["চারিত্রিক সনদ"] },
  { kind: "attested_copies", pattern: /সত্যায়িত.{0,30}(?:ফটোকপি|অনুলিপি|ছায়ালিপি)|(?:ফটোকপি|অনুলিপি).{0,60}সত্যায়িত/ },
  { kind: "exam_photos", pattern: /(?:কপি|সদ্য|সাইজের|তোলা|\d ?(?:\([^)]{1,6}\) ?)?টি).{0,30}(?:রঙ্?গি?ন )?ছবি/ },
  { kind: "viva_applicant_copy", pattern: /applicant'?s?\s*(?:copy|কপি)|application form/i },
  { kind: "viva_admit_card", pattern: /প্রবেশপত্র|admit card/i },
  { kind: "experience", pattern: /অভিজ্ঞতার? ?(?:সনদ|প্রমাণ)/ },
  { kind: "computer_certificate", pattern: /কম্পিউটার.{0,40}সনদ/ },
  { kind: "driving_licence", pattern: /ড্রাইভিং লাইসেন্স/ },
  { kind: "employer_noc", pattern: /অনাপত্তি|অনুমতি ?পত্র|\bNOC\b/, damaged: ["কর্তৃপক্ষের অনুমতিপত্র"] },
  { kind: "quota_freedom_fighter", pattern: /মুক্তিযোদ্ধা/, damaged: ["মুক্তিযোদ্ধার সন্তান"] },
  { kind: "quota_other", pattern: /প্রতিবন্ধী|নৃ-?\s?গোষ্ঠী|তৃতীয় লিঙ্গ/, damaged: ["শারীরিক প্রতিবন্ধী"] },
  { kind: "orphan", pattern: /এতিম/ },
];

const NID = /জাতীয় পরিচ\S{0,3} ?পত্র/;
const BIRTH = /জন্ম ?(?:নিবন্ধন|সনদ)/;
const EITHER = /(?:জাতীয় পরিচ\S{0,3} ?পত্র|জন্ম ?(?:নিবন্ধন|সনদ))[^।;]{0,12}(?:\/|অথবা|বা )|পত্র[^।;]{0,12}(?:\/|অথবা|অেবা|বা)\s*(?:অনলাইন\s*)?জন্ম/;

const PASSAGE_LINES = 30;
const VIVA_TIME = /মৌখিক পরীক্ষা(?:র|য়)?(?: সময়| দিন| অংশ|র সময়)/;
const PAPERS = /মূল ?কপি|সনদ|কাগজ|দলিল|প্রমাণপত্র/;
const ONLINE_SECTION = /অনলাইনে? আবেদনপত্র পূরণ|pixel|teletalk\.com|user\s*id/i;

interface Passage {
  from: number;
  to: number;
}

/** Passages that begin with papers for the viva; each ends where the online instructions begin. */
function vivaPassages(reading: Reading): Passage[] {
  const { lines } = reading;
  const near = (i: number, n: number) => lines.slice(i, i + n).map((l) => l.text).join(" ");
  const starts = lines.flatMap((l, i) => {
    if (ONLINE_SECTION.test(near(i, 2))) return [];
    const named = VIVA_TIME.test(near(i, 2)) && PAPERS.test(near(i, 3));
    return named || (mentionsDamaged(l.text, "মৌখিক পরীক্ষার সময়") && (mentionsDamaged(near(i, 3), "শিক্ষাগত যোগ্যতা") || mentionsDamaged(near(i, 2), "কাগজপত্রের"))) ? [i] : [];
  });
  return starts.map((from) => {
    const end = lines.findIndex((l, i) => i > from && ONLINE_SECTION.test(l.text));
    return { from, to: Math.min(end === -1 ? lines.length : end, from + PASSAGE_LINES) };
  });
}

/** The identity papers, keeping "either of the two" apart from "both". */
function identity(reading: Reading, from: number, to: number): Finding<DocumentKind>[] {
  const lines = reading.lines.slice(from, to);
  const text = lines.map((l) => l.text).join(" ");
  const locate = (test: (t: string) => boolean) => lines.find((l, i) => test(`${l.text} ${lines[i + 1]?.text ?? ""}`));
  const nid = locate((t) => NID.test(t) || mentionsDamaged(t, "জাতীয় পরিচয়পত্র"));
  const birth = locate((t) => BIRTH.test(t) || mentionsDamaged(t, "জন্ম নিবন্ধন"));
  const found = (value: DocumentKind, l: { page: number; confidence: number }) => ({ value, page: l.page, confidence: l.confidence });
  if (nid && EITHER.test(text)) return [found("identity", nid)];
  return [...(nid ? [found("nid", nid)] : []), ...(birth ? [found("birth_certificate", birth)] : [])];
}

/**
 * What to bring to the viva. Circulars may mention the viva several times, so the passage that names
 * the most papers is taken as the list; the employer's letter often stands in a sentence of its own.
 */
function vivaDocuments(reading: Reading): Finding<DocumentKind>[] {
  let list: Finding<DocumentKind>[] = [];
  let letter: Finding<DocumentKind> | undefined;
  const passages = vivaPassages(reading);
  for (const { from, to } of passages) {
    const found = [...identity(reading, from, to), ...findStatements(reading, VIVA, from, to)];
    const papers = found.filter((f) => f.value !== "employer_noc");
    letter ??= findStatements(reading, VIVA, from, Math.min(to, from + 3)).find((f) => f.value === "employer_noc") ?? found.find((f) => f.value === "employer_noc");
    // On a tie the later start is the tighter one.
    if (papers.length >= list.length) list = papers;
  }
  return [...list, ...(letter ? [letter] : [])];
}

/** Lists the papers and details the circular itself asks for. */
export const extractDocuments = (reading: Reading): Finding<DocumentKind>[] => [...findStatements(reading, ONLINE), ...vivaDocuments(reading)];
