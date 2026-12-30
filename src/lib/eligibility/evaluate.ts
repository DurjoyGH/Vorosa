import type { ExtractedCircular } from "@/lib/extractors/pdf-extractor";
import type { EligibilityReason, EligibilityResult } from "@/lib/types";
import { classifyRequirement } from "./classifier";
import { matchPosition, type JobIdentity } from "./match-position";
import { readingProblem } from "./ocr-gate";

export function needsReview(reason: EligibilityReason): EligibilityResult {
  return { status: "needs_review", reason, minimumEducation: null, levels: [], additionalRequirements: [], position: null };
}

export interface ReadCircular extends Pick<ExtractedCircular, "textKind" | "positions"> {
  /** True once a scan has been read by OCR. */
  ocrDone?: boolean;
  organizations?: string[];
}

/** Classifies one listed post using only its own row in the circular. */
export function evaluateJob(job: JobIdentity, circular: ReadCircular): EligibilityResult {
  if (circular.textKind === "unreadable") return needsReview("circular_unreadable");
  if ((circular.organizations?.length ?? 0) > 1) return needsReview("circular_mismatch");
  if (circular.positions.length === 0) {
    if (circular.textKind === "scanned" && !circular.ocrDone) return needsReview("scanned_circular");
    if (circular.textKind === "legacy_font") return needsReview("legacy_font");
    return needsReview("no_position_table");
  }
  const position = matchPosition(job, circular.positions);
  if (!position) return needsReview("position_not_matched");
  const result = { ...classifyRequirement(position.educationText, position.otherText), position };
  const { ocr } = position;
  if (!ocr || result.status === "needs_review" || readingProblem(job, { ...position, ocr }) === null) return result;
  return { ...needsReview("ocr_uncertain"), position };
}
