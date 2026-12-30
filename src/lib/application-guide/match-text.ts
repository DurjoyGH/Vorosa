import { damagedVariants } from "@/lib/eligibility/match-position";
import type { Reading } from "./reading";
import type { Finding } from "./types";

/**
 * A rule finds a statement either by its exact wording, or, in PDFs whose Bengali letters are
 * scrambled, by the consonants of a phrase. The phrase must be long and must not rely on "না",
 * because scrambled text cannot tell a sentence from its opposite.
 */
export interface TextRule<K> {
  kind: K;
  pattern: RegExp;
  damaged?: string[];
}

const phraseKeys = new Map<string, string[]>();
const keysOf = (phrase: string) => {
  let keys = phraseKeys.get(phrase);
  if (!keys) phraseKeys.set(phrase, (keys = damagedVariants(phrase)));
  return keys;
};
const MIN_KEY = 5;

/** True when the consonants of `phrase` appear in `text` under one of the known letter substitutions. */
export function mentionsDamaged(text: string, phrase: string): boolean {
  const variants = damagedVariants(text);
  const [clean, ...keys] = keysOf(phrase);
  // Either the substitution was undone in the text, or it also changed the phrase in the same way.
  return (clean!.length >= MIN_KEY && variants.some((v) => v.includes(clean!))) || keys.some((key, i) => key.length >= MIN_KEY && variants[i + 1]!.includes(key));
}

/** Applies the rules to lines `from` to `to`, joining neighbours so that wrapped sentences still match. */
export function findStatements<K>(reading: Reading, rules: TextRule<K>[], from = 0, to = reading.lines.length): Finding<K>[] {
  const windows = reading.lines.slice(from, to).map((line, i) => ({ line, text: [line, ...reading.lines.slice(from + i + 1, Math.min(to, from + i + 3))].map((l) => l.text).join(" ") }));
  return rules.flatMap(({ kind, pattern, damaged }) => {
    const matches = (text: string) => pattern.test(text) || Boolean(damaged?.some((phrase) => mentionsDamaged(text, phrase)));
    let at = windows.findIndex(({ text }) => matches(text));
    if (at === -1) return [];
    // The first window that matches may start before the statement, even on the page before it.
    for (let moves = 0; moves < 2 && at + 1 < windows.length && matches(windows[at + 1]!.text); moves++) at++;
    const { page, confidence } = windows[at]!.line;
    return [{ value: kind, page, confidence }];
  });
}
