import type { AdditionalRequirement, EducationLevel } from "@/lib/types";

/** Raise this whenever a rule changes: stored jobs are then reclassified from cached circulars. */
export const CLASSIFIER_VERSION = 2;

export const LEVEL_ORDER: EducationLevel[] = ["class8", "ssc", "hsc", "diploma", "bachelor", "master"];

/** Levels an HSC-passed candidate satisfies. */
export const ACCEPTED_LEVELS: ReadonlySet<EducationLevel> = new Set(["class8", "ssc", "hsc"]);

/**
 * Many circulars embed fonts with wrong character maps, so "মাধ্যমিক" may be
 * extracted as "মাধ্যশমক", "মাধ্যত্ত্বমক" or "মাoিমক". The patterns below accept those
 * observed spellings. They run on *squashed* text: lower case, ASCII digits,
 * no spaces or punctuation (see `squash`).
 *
 *  I  = the vowel sign ি in its correct or garbled forms
 *  X  = a conjunct lost to a stray non-Bengali glyph
 */
const I = "(?:ি|শ|ত্ত্ব)?";
const X = "[^\\u0980-\\u09ff]{1,2}";
const MADHYAMIK = `মা(?:ধ্য|${X})${I}ম${I}ক`;
const UCCHA = `উ(?:চ্চ|চ্|চ|${X})`;

export interface LevelRule {
  level: EducationLevel;
  pattern: RegExp;
}

export const LEVEL_RULES: LevelRule[] = [
  { level: "hsc", pattern: new RegExp(`${UCCHA}${MADHYAMIK}`) },
  { level: "hsc", pattern: /এইচএস(?:সি|শস|ত্ত্বস|িস)|hsc(?!ore)|highersecondary|intermediate|দ্বাদশশ্রে|ইন্টারমিডিয়েট|class(?:12|xii|twelve)|12thclass|grade12/ },
  { level: "ssc", pattern: new RegExp(`(?<!${UCCHA})(?<!নিম্ন)${MADHYAMIK}`) },
  { level: "ssc", pattern: /এসএস(?:সি|শস|ত্ত্বস|িস)|(?<![a-z])ssc|(?<!higher)secondaryschool|class10|দশমশ্রে/ },
  { level: "class8", pattern: /জু(?:নি|শন|ত্ত্বি|ত্ত্বন|িন)য়(?:া)?রস্কুল|juniorschool|জেএস(?:সি|শস|ত্ত্বস)|(?:রজ|বজ)এস(?:শস|ত্ত্বস)|অষ্টম|(?<![a-z])jsc|class(?:8|viii|eight)(?!\d)|8thclass/ },
  { level: "diploma", pattern: /ড(?:ি)?(?:প্ল|প্|দল|ল)(?:ো|া|ে)*মা|diploma/ },
  // স্নাতক, including স্নাতদকাত্তর (master) handled below, and "iাতক" with a lost conjunct.
  { level: "bachelor", pattern: /াতক(?!ো(?:ত্তর|ত্ত))|স্নাতক(?!োত্তর)|bachelor|honou?rs|(?:under)?graduat(?:e|ion)|(?<![a-z])(?:bsc|bba|bcom|bss|llb|mbbs|beng)(?![a-z]{2}(?<!in|fr|ho))|বিএসসি|বিকম|বিবিএ|বিএসএস|এলএলবি|এমবিবিএস|ফাজিল/ },
  // A university is only ever named for a degree.
  { level: "bachelor", pattern: new RegExp(`বি?শ্ব${I}ব${I}(?:দ্যাল|বদ্যাল)|িব${X}িব|ব${X}িব(?:দ্যা|${X})|university`) },
  { level: "master", pattern: /াত(?:কো|দকা|েকা|সকা|কে)ত্ত|মাস্টার্স|master(?:s|of|degree|in)|এমএস(?:সি|এস)|এমবিএ|এমকম|(?<![a-z])(?:mba|msc|mss|mcom)|postgraduat|কামিল/ },
];

/** Requirements beyond education that a candidate should know about. */
export const ADDITIONAL_RULES: { key: AdditionalRequirement; pattern: RegExp }[] = [
  { key: "typing", pattern: /মুদ্রাক্ষ|টাইপ|সাঁট|প্রতি?ম|প্রশতশমশ|প্রত্ত্বতত্ত্বমত্ত্ব|টাইিপং|typing|wordsperminute|shorthand/ },
  { key: "computer", pattern: /কম্পিউটার|ক(?:শি|দি|ত্ত্বি|শম্প|িj|ি.)?িউটা|কশিউটা|কত্ত্বিউটার|কিউটার|computer|msoffice/ },
  { key: "driving_licence", pattern: /ড্রাইভিংলাই|ড্রাই.{0,6}লাই|লাই(?:সে|দস|েস)ন্স|driving|licen[cs]e/ },
  { key: "trade_certificate", pattern: /ট্রেডস|ট্রেডক|(?:রট্র|বট্র|ট্রে)ড(?:স|ক)|tradec|tradecourse/ },
  { key: "science_group", pattern: /বিজ্ঞানব|বিজ্ঞানশাখা|(?:ত্ত্বব|শব)জ্ঞা(?:ন|ি)(?:ত্ত্বব|শব)(?:ভা|িা)|sciencegroup/ },
  { key: "commerce_group", pattern: /বাণিজ্যব|বাণিজ্যশাখা|বািণজ.{0,2}িবভাগ|বাশণজ্যশবভাগ|commercegroup|businessstudies/ },
  { key: "experience", pattern: /বছরেরঅভিজ্ঞতা|বছরেরবাস্তবঅভিজ্ঞতা|yearsexperience|yearsofexperience/ },
];

export function levelRank(level: EducationLevel): number {
  return LEVEL_ORDER.indexOf(level);
}
