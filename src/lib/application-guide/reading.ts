import { toAsciiDigits } from "@/lib/text";
import type { Finding, InstructionPage, ReadLine } from "./types";

/** One complete reading of a circular's instructions, with the way back from text to page. */
export interface Reading {
  text: string;
  lines: { text: string; page: number; confidence: number }[];
  /** Wraps a value with the page and confidence of the text between two positions. */
  find<T>(value: T, from: number, to?: number): Finding<T>;
}

/** Same digits, signs and spacing for every source; letters are left as they are. */
export const normalizeLine = (text: string) =>
  toAsciiDigits(text.normalize("NFC")).replace(/[\u200b-\u200d]/g, "").replace(/৷/g, "।").replace(/[×✕]/g, "x").replace(/[’‘`]/g, "'").replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();

export function toReading(pages: InstructionPage[], index: number): Reading {
  const lines = pages.flatMap(({ page, readings }) =>
    (readings[index] ?? []).map(([text, confidence]: ReadLine) => ({ text: normalizeLine(text), page, confidence })).filter((l) => l.text),
  );
  const starts: number[] = [];
  let text = "";
  for (const line of lines) {
    starts.push(text.length);
    text += `${line.text} `;
  }
  return {
    text,
    lines,
    find(value, from, to = from) {
      const at = Math.max(0, starts.findLastIndex((s) => s <= from));
      const end = Math.max(at, starts.findLastIndex((s) => s <= to));
      return { value, page: lines[at]!.page, confidence: Math.min(...lines.slice(at, end + 1).map((l) => l.confidence)) };
    },
  };
}
