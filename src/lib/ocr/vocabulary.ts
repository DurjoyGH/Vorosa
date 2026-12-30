/**
 * Words that appear in requirements of school-level posts. OCR confidence does not reveal every
 * mistake (স্নাতক, "graduate", has been read as রাতক with 86% confidence), so a scanned
 * requirement is only trusted when every one of its words is in this list.
 *
 * Never add a word that names a degree or diploma: an unknown word sends the post to review,
 * which is always the safe outcome.
 */
const TEXT = `
কোন কোনো স্বীকৃত শিক্ষা বোর্ড বোর্ডের শিক্ষাবোর্ড শিক্ষাবোর্ডের হতে হইতে থেকে অন্যূন অন্যুন অন্যন ন্যূনতম ন্যুনতম কমপক্ষে
প্রথম দ্বিতীয় তৃতীয় বিভাগ বিভাগে বিভাগসহ শ্রেণি শ্রেণী শ্রেণির শ্রেণীর জিপিএ জিপিএসহ জিপিএতে তে সহ এ এর ও বা অথবা এবং
উচ্চ মাধ্যমিক উচ্চমাধ্যমিক স্কুল সার্টিফিকেট জুনিয়র সমমান সমমানের পরীক্ষা পরীক্ষায় উত্তীর্ণ উত্তীর্ণসহ পাস পাশ পাসসহ পাশসহ
এইচ এস সি এইচএসসি এসএসসি জেএসসি অষ্টম বিজ্ঞান বাণিজ্য ব্যবসায় মানবিক শাখা শাখায় শিক্ষাগত যোগ্যতা যোগ্যতাসহ
কম্পিউটার কম্পিউটারে কম্পিউটারের চালনা চালনায় চালনার চালানোর চালাতে ব্যবহার ব্যবহারে ব্যবহারের ক্ষেত্রে দক্ষতা দক্ষতাসহ দক্ষ
প্রশিক্ষণ প্রশিক্ষণপ্রাপ্ত প্রাপ্ত মুদ্রাক্ষর মুদ্রাক্ষরে মুদ্রাক্ষরিক সর্বনিম্ন গতি গতিসহ গতির প্রতি মিনিটে প্রতিমিনিটে বাংলা বাংলায় ইংরেজি
ইংরেজিতে ইংরেজী ইংরেজীতে শব্দ শব্দের শব্দসহ থাকতে থাকিতে হবে হইবে হতেহবে বিশ পঁচিশ ত্রিশ ওয়ার্ড প্রসেসিং ডাটা ডেটা এন্ট্রি টাইপ টাইপিং
টাইপিংএ ইমেইল ই মেইল ফ্যাক্স মেশিন মেশিনে ফটোকপি ইন্টারনেট ইত্যাদি অভিজ্ঞতা অভিজ্ঞতার অভিজ্ঞ অভিজ্ঞতাসম্পন্ন সম্পন্ন কাজে কাজের কাজ বাস্তব
সংশ্লিষ্ট বিষয়ে বছর বছরের বৎসর বৎসরের এক দুই তিন চার পাঁচ অগ্রাধিকার দেওয়া দেয়া প্রার্থী প্রার্থীদের প্রার্থীকে প্রার্থীদেরকে প্রার্থীর
সুস্বাস্থ্য সুস্বাস্থ্যের সু স্বাস্থ্যের স্বাস্থ্যবান সুঠাম দেহের দেহ শারীরিক গঠন শারীরিকভাবে যোগ্য অধিকারী কর্মঠ সৎ সাহসী হইতেহইবে
হালকা ভারী গাড়ি গাড়ী যানবাহন যানবাহনের গাড়িচালনার ড্রাইভিং লাইসেন্স লাইসেন্সধারী লাইসেন্সসহ বৈধ হালনাগাদ মোটর মটর সাইকেল মোটরসাইকেল বাইসাইকেল
সরকারি সরকারী প্রতিষ্ঠান প্রতিষ্ঠানে প্রতিষ্ঠানের কর্মচারী কর্মকর্তা কর্মকর্তাকর্মচারী নিয়োগ বিধিমালা অনুযায়ী অনুসারে গৃহীত তফসিল তপশিল তফসিলে বর্ণিত
ভূমি মন্ত্রণালয় মন্ত্রণালয়ের মাঠ পর্যায় পর্যায়ের জেলা প্রশাসক উপজেলা নির্বাহী অফিসার অফিসারের কার্যালয় কার্যালয়ের পদ পদে পদের জন্য
নিরাপত্তা প্রহরী বেসামরিক সামরিক সশস্ত্র বাহিনীর অবসরপ্রাপ্ত সদস্য সদস্যদের পুরুষ মহিলা উচ্চতা বুকের মাপ ইঞ্চি ফুট ওজন
যে সকল সব তবে শর্ত থাকে করতে করার করা চাকরি চাকরির চাকুরি চাকুরির রান্না রান্নার পরিচ্ছন্নতা বাগান মালী হিসেবে হিসাবে অন্যান্য
কর গ্রেড ১০তম ২০তম প্রার্থীগণ প্রার্থীগণকে হইবেন হবেন মোতাবেক বিধি জাত হরিজন সম্প্রদায়ের পাবেন সরকার কর্তৃক প্রদত্ত প্রদান পূর্ব যথাক্রমে প্রাধান্য
পেশাদার সুইপার সহকারী পরীক্ষাগারে যন্ত্রপাতি পরিষ্কার পরিস্কার রক্ষণাবেক্ষণ কর্ম প্রিন্টিং প্রেসে মেশিনম্যান কোর্স সংশোধিত জীব বৈদ্যুতিক লাইন সংযোগ মেরামত
স্প্রেডশিট স্প্রেডসিট প্রেজেন্টেশন বেসিক ট্রাবলসুটিং সাঁটলিপি সাঁটলিপিতে সিজিপিএ
`;

/** Misreadings seen again and again in real scans, each checked against its page image. */
const MISREADINGS = "সাটিফিকেট হ্বে উত্তীণ সর্বনিয় বোড্ড অনন্য";

/** Degree and diploma words, listed to prove in tests that none of them can pass as known. */
export const DEGREE_WORDS = [
  "স্নাতক", "স্নাতকোত্তর", "ডিগ্রি", "ডিগ্রী", "ডিগ্রিসহ", "ডিপ্লোমা", "ডিপ্লোমাসহ", "বিশ্ববিদ্যালয়", "বিশ্ববিদ্যালয়ের", "সম্মান", "সম্মানসহ", "সম্মানের", "অনার্স",
  "মাস্টার্স", "বিএ", "বিএসসি", "বিএসএস", "বিকম", "বিবিএ", "এমএ", "এমএসসি", "এমএসএস", "এমবিএ", "এমকম", "এমবিবিএস", "এলএলবি", "ফাজিল", "কামিল",
  "ইঞ্জিনিয়ারিং", "সিজিপিএসহ", "সিজিপিএতে", "কলেজ", "গ্রাজুয়েট",
].map((w) => normalizeWord(w));

export function normalizeWord(word: string): string {
  return word.normalize("NFC").replace(/[\u200b-\u200d]/g, "");
}

export const KNOWN_WORDS: ReadonlySet<string> = new Set(`${TEXT} ${MISREADINGS}`.split(/\s+/).filter(Boolean).map(normalizeWord));

/** Number of single-character changes between two words. */
export function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = row;
  }
  return previous[b.length]!;
}

const FUZZY_LENGTH = 7;
const nearDegree = (word: string) => DEGREE_WORDS.some((d) => distance(word, d) <= 2);
const FUZZY_WORDS = [...KNOWN_WORDS].filter((w) => w.length >= FUZZY_LENGTH && !nearDegree(w));

/** Long words may differ by one character, unless they come near a word that means a degree. */
export function isKnownWord(word: string): boolean {
  const w = normalizeWord(word);
  if (KNOWN_WORDS.has(w)) return true;
  return w.length >= FUZZY_LENGTH - 1 && !nearDegree(w) && FUZZY_WORDS.some((k) => Math.abs(k.length - w.length) <= 1 && distance(k, w) <= 1);
}
