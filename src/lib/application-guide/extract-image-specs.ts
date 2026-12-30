import type { Reading } from "./reading";
import type { Finding, ImageSize } from "./types";

export interface ImageSpecs {
  photoSize: Finding<ImageSize> | null;
  photoMaxKb: Finding<number> | null;
  signatureSize: Finding<ImageSize> | null;
  signatureMaxKb: Finding<number> | null;
  imageFormat: Finding<string> | null;
}

/** The words for signature and photo, with the spellings that damaged fonts produce. */
const SUBJECT = /(স্বাক্ষ|সাক্ষর|াক্ষর|bাZ|া র|signature)|(ছবি|ছশব|ছত্ত্বব|ছিব|ছদব|photo|picture)/gi;
const SUBJECT_REACH = 70;
/**
 * "দৈর্ঘ্য 300 x প্রস্থ 80 pixel". The "x" is often read as a digit next to "প্রস্থ", and that word
 * may lose its first letters.
 */
const WIDTH_WORD = "[€»]?(?:প্র|্র)[^\\d,;।]{1,8}";
const SIZE = new RegExp(`(?<!\\d)(\\d{2,3})(?:\\d?\\s*,?\\s*[^\\d,;।]{0,6}${WIDTH_WORD}|[^\\d,;।]{1,16}?)(?<!\\d)(\\d{2,3})\\s*\\)?\\s*(?:pixel|px|পিক্সেল)`, "gi");
/** "৩০০" looks like "woo" to the Latin half of the OCR model; no other number does. */
const readLetters = (text: string) => text.replace(/(?<![a-z])woo(?=\s*[),x]|\s*(?:pixel|px|পিক্সেল))/gi, "300");
const MAX_KB = /(?<!\d)(\d{2,3})\s*(?:kb|কেবি|কিলোবাইট)(?![a-z])/gi;
const FORMAT = /(?<![a-z])(jpe?g|png)(?![a-z])/i;

/** Which image a specification at `at` belongs to: the one named last before it. */
function subjectBefore(text: string, at: number): "photo" | "signature" | null {
  const last = [...text.slice(Math.max(0, at - SUBJECT_REACH), at).matchAll(SUBJECT)].at(-1);
  return last ? (last[1] ? "signature" : "photo") : null;
}

/** Reads the upload requirements the circular states. Two different values for one image cancel each other. */
export function extractImageSpecs(reading: Reading): ImageSpecs {
  const text = readLetters(reading.text);
  const pick = <T>(subject: "photo" | "signature", pattern: RegExp, valueOf: (m: RegExpMatchArray) => T): Finding<T> | null => {
    const found = [...text.matchAll(pattern)].filter((m) => subjectBefore(text, m.index!) === subject);
    const values = new Set(found.map((m) => JSON.stringify(valueOf(m))));
    return values.size === 1 ? reading.find(valueOf(found[0]!), found[0]!.index!) : null;
  };
  const size = (m: RegExpMatchArray): ImageSize => ({ width: Number(m[1]), height: Number(m[2]) });
  const kilobytes = (m: RegExpMatchArray) => Number(m[1]);
  const format = FORMAT.exec(text);
  return {
    photoSize: pick("photo", SIZE, size),
    photoMaxKb: pick("photo", MAX_KB, kilobytes),
    signatureSize: pick("signature", SIZE, size),
    signatureMaxKb: pick("signature", MAX_KB, kilobytes),
    imageFormat: format && reading.find(format[1]!.toUpperCase().replace("JPEG", "JPG"), format.index),
  };
}
