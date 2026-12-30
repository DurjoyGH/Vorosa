import { readFileSync } from "node:fs";
import { toReading } from "@/lib/application-guide/reading";
import type { InstructionPage } from "@/lib/application-guide/types";

/** Real instruction pages: both OCR readings of scanned circulars published by government offices. */
export const fixture = (name: string): InstructionPage[] => JSON.parse(readFileSync(`tests/fixtures/instructions/${name}.json`, "utf8"));

export const first = (name: string) => toReading(fixture(name), 0);
export const second = (name: string) => toReading(fixture(name), 1);

/** One page of typed lines, for sentences that no fixture contains. */
export const page = (...lines: string[]): InstructionPage[] => [{ page: 1, readings: [lines.map((l) => [l, 95])] }];
export const read = (...lines: string[]) => toReading(page(...lines), 0);
