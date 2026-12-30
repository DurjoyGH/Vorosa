import { toAsciiDigits } from "@/lib/text";
import type { EducationLevel, EligibilityResult } from "@/lib/types";
import { ACCEPTED_LEVELS, ADDITIONAL_RULES, LEVEL_RULES, levelRank } from "./rules";

export type RequirementResult = Omit<EligibilityResult, "position">;

/** Lower-cases and removes spacing and punctuation, which broken PDF text places at random. */
export function squash(text: string): string {
  return toAsciiDigits(text.normalize("NFC").toLowerCase()).replace(/[\s\u200b-\u200d.,;:।()[\]{}'"’‘“”\-–—_/]+/g, "");
}

export function findLevels(squashed: string): EducationLevel[] {
  const found = new Set(LEVEL_RULES.filter((r) => r.pattern.test(squashed)).map((r) => r.level));
  return [...found].sort((a, b) => levelRank(a) - levelRank(b));
}

/**
 * Decides whether an HSC-passed candidate meets one post's requirement.
 *
 * Deliberately conservative: a post is eligible only when an accepted level is
 * named and nothing higher appears anywhere in its row. Mixed evidence always
 * goes to review rather than to the public site.
 */
export function classifyRequirement(educationText: string, otherText = ""): RequirementResult {
  const education = squash(educationText);
  const levels = findLevels(education);
  const everywhere = findLevels(education + "|" + squash(otherText));
  const accepted = levels.filter((l) => ACCEPTED_LEVELS.has(l));
  const higher = everywhere.filter((l) => !ACCEPTED_LEVELS.has(l));
  const additionalRequirements = ADDITIONAL_RULES.filter((r) => r.pattern.test(education)).map((r) => r.key);
  const base = { levels: [...new Set([...levels, ...higher])], additionalRequirements };

  if (accepted.length === 0 && higher.length === 0) {
    return { ...base, status: "needs_review", reason: "no_education_found", minimumEducation: null };
  }
  if (accepted.length > 0 && higher.length > 0) {
    return { ...base, status: "needs_review", reason: "conflicting_education", minimumEducation: null };
  }
  if (higher.length > 0) {
    // A diploma listed beside a degree is an extra condition, so the lowest degree is the real minimum.
    const minimum = higher.find((l) => l !== "diploma") ?? higher[0]!;
    return { ...base, status: "not_eligible", reason: "matched_rule", minimumEducation: minimum };
  }
  // With several accepted levels, state the highest so nobody is told they need less than the circular says.
  return { ...base, status: "eligible", reason: "matched_rule", minimumEducation: accepted.at(-1)! };
}
