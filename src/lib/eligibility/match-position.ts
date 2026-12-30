import type { CircularPosition } from "@/lib/types";

const MIN_SCORE = 0.62;
const MIN_MARGIN = 0.06;

/** Consonants only: vowel signs are what broken fonts damage most. */
const consonants = (s: string) => s.normalize("NFC").replace(/য়/g, "য়").replace(/[^\u0995-\u09b9\u09ce\u09dc-\u09dfa-z0-9]/g, "");

const latin = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Undoes the letter substitutions seen in circulars whose fonts carry a wrong character map. */
export function damagedVariants(title: string): string[] {
  const t = title.normalize("NFC");
  return [
    t,
    t.replace(/ত্ত্ব/g, "").replace(/র(?=[ক-হ])/g, "").replace(/দ/g, "").replace(/ি(?=[\sক-হ]|$)/g, "ন"),
    t.replace(/ত্ত্ব/g, "").replace(/দ/g, ""),
    t.replace(/শ/g, "").replace(/[দব](?=[ক-হ])/g, ""),
    t.replace(/শ/g, "").replace(/ন(?=র)/g, ""),
  ].map(consonants);
}

function lcs(a: string, b: string): number {
  let previous = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = [0];
    for (let j = 1; j <= b.length; j++) {
      row[j] = a[i - 1] === b[j - 1] ? previous[j - 1]! + 1 : Math.max(previous[j]!, row[j - 1]!);
    }
    previous = row;
  }
  return previous[b.length]!;
}

const overlap = (a: string, b: string) => (a && b ? (2 * lcs(a, b)) / (a.length + b.length) : 0);

/** How alike two Bengali titles are by their consonants, from 0 to 1. */
export const similarity = (a: string, b: string) => overlap(consonants(a), consonants(b));

export interface JobIdentity {
  title: string;
  titleBn: string | null;
  vacancy: number | null;
}

/** Listings add the office in brackets ("রানার (টাঙ্গাইল বিভাগ)"), which the circular's title column leaves out. */
const withoutOffice = (title: string) => [title, title.replace(/\s*\([^()]*\)\s*$/, ""), title.replace(/\s*\([^()]*\)/g, "")];

export function titleScore(job: JobIdentity, position: CircularPosition): number {
  const bengali = [...new Set(withoutOffice(job.titleBn ?? "").map(consonants))];
  return Math.max(
    ...damagedVariants(position.title).flatMap((v) => bengali.map((b) => overlap(b, v))),
    overlap(latin(job.title), latin(position.title)),
  );
}

/** False only when the circular states a vacancy that disagrees with the listing. */
export function vacancyAgrees(job: JobIdentity, position: CircularPosition): boolean {
  if (job.vacancy === null) return true;
  if (position.vacancyParts) return position.vacancyParts.includes(job.vacancy) || position.vacancyParts.reduce((a, b) => a + b, 0) === job.vacancy;
  return position.vacancy === null || position.vacancy === job.vacancy;
}

/**
 * Finds the circular row for a listed post. The vacancy must not disagree, and
 * the best title must clearly beat the runner-up; otherwise there is no match.
 */
export function matchPosition(job: JobIdentity, positions: CircularPosition[]): CircularPosition | null {
  const ranked = positions
    .filter((p) => vacancyAgrees(job, p))
    .map((position) => ({ position, score: titleScore(job, position) }))
    .sort((a, b) => b.score - a.score);
  const [best, second] = ranked;
  if (!best || best.score < MIN_SCORE) return null;
  if (second && best.score - second.score < MIN_MARGIN) return null;
  return best.position;
}
