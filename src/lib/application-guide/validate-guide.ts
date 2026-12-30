import { DOCUMENTS } from "./labels";
import type { ApplicationGuide, Fact, FeeTier, Finding, GuideReading, GuideState, ListedItem } from "./types";

/** Below this line confidence even matching readings are not trusted. */
const MIN_CONFIDENCE = 60;
/**
 * A digit misread as another digit leaves no trace, so numbers need two agreeing readings. A whole
 * sentence cannot appear by accident: one clear reading of it is enough.
 */
const MIN_SENTENCE_CONFIDENCE = 80;

const uncertain = (page: number): Fact<never> => ({ value: null, state: "needs_review", page, confidence: 0 });
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

type Method = ApplicationGuide["method"];
type Checked = Omit<ApplicationGuide, "version" | "state" | "confidence" | "pages" | "createdAt">;

/**
 * One value from all readings: at least two must give it and none may give another. A reading that
 * could not make the value out does not count against it. Null when no reading mentions the subject.
 */
function check<T>(found: (Finding<T> | null)[], mentioned: (number | undefined)[], method: Method): Fact<T> | null {
  const present = found.filter((f) => f !== null);
  const needed = method === "ocr" ? 2 : 1;
  const [a] = present;
  if (a && present.length >= needed && present.every((f) => equal(f.value, a.value))) {
    const confidence = Math.min(...present.map((f) => f.confidence));
    if (confidence >= MIN_CONFIDENCE) return { value: a.value, state: "verified", page: a.page, confidence };
  }
  const page = a?.page ?? mentioned.find((p) => p !== undefined);
  return page === undefined ? null : uncertain(page);
}

const samePosts = (a: FeeTier, b: FeeTier) => a.group === b.group && a.scope === b.scope && equal(a.ranges, b.ranges);

function checkFees(readings: GuideReading[], method: Method): Pick<Checked, "fees" | "feesComplete"> {
  const needed = method === "ocr" ? 2 : 1;
  const all = readings.flatMap((r) => r.fees);
  const fees: Fact<FeeTier>[] = [];
  for (const tier of all) {
    if (fees.some((f) => equal(f.value, tier.value))) continue;
    const agreeing = all.filter((o) => equal(o.value, tier.value));
    const contradicted = all.some((o) => samePosts(o.value, tier.value) && !equal(o.value, tier.value));
    const confidence = Math.min(...agreeing.map((o) => o.confidence));
    if (agreeing.length >= needed && !contradicted && confidence >= MIN_CONFIDENCE) fees.push({ value: tier.value, state: "verified", page: tier.page, confidence });
  }
  // Two fees for one post mean that a number of a range was misread, even if every reading agrees on it.
  const numbered = fees.flatMap(({ value }) => (value!.group === "general" && value!.scope !== "all" ? [value!] : []));
  const covered = numbered.flatMap((t) => t.ranges.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, i) => from + i)));
  if (new Set(covered).size < covered.length || new Set(numbered.map((t) => t.scope)).size > 1) return { fees: fees.filter((f) => !numbered.includes(f.value!)), feesComplete: false };
  // Every fee was confirmed, and enough readings found exactly these and nothing unclear.
  const clear = readings.filter((r) => r.unclearFeePage === null && r.fees.length === fees.length);
  return { fees, feesComplete: clear.length >= needed && all.every((t) => fees.some((f) => equal(f.value, t.value))) };
}

function checkList<K>(lists: Finding<K>[][], method: Method): ListedItem<K>[] {
  const all = new Map<K, Finding<K>[]>();
  for (const list of lists) for (const f of list) all.set(f.value, [...(all.get(f.value) ?? []), f]);
  const order = [...all.keys()];
  return order.map((kind) => {
    const found = all.get(kind)!;
    const best = found.reduce((a, b) => (b.confidence > a.confidence ? b : a));
    const agreed = found.length === lists.length && lists.length > (method === "ocr" ? 1 : 0) && Math.min(...found.map((f) => f.confidence)) >= MIN_CONFIDENCE;
    return { kind, state: agreed || best.confidence >= MIN_SENTENCE_CONFIDENCE ? "verified" : "needs_review", page: best.page, confidence: best.confidence };
  });
}

/** Compares the readings and keeps a value only when nothing speaks against it. */
export function checkReadings(readings: GuideReading[], method: Method): Checked {
  const value = <T>(get: (r: GuideReading) => Finding<T> | null, mention?: keyof GuideReading["mentioned"]) => check(readings.map(get), mention ? readings.map((r) => r.mentioned[mention]) : [], method);
  const hosts = [...new Set(readings.flatMap((r) => r.hosts))];
  return {
    method,
    hosts,
    opensAt: value((r) => r.opensAt),
    closesAt: value((r) => r.closesAt, "dates"),
    payWithinHours: value((r) => r.payWithinHours),
    photoSize: value((r) => r.photoSize, "size"),
    photoMaxKb: value((r) => r.photoMaxKb, "kb"),
    signatureSize: value((r) => r.signatureSize, "size"),
    signatureMaxKb: value((r) => r.signatureMaxKb, "kb"),
    imageFormat: value((r) => r.imageFormat),
    ...checkFees(readings, method),
    sms: value((r) => r.sms, "sms"),
    documents: checkList(readings.map((r) => r.documents), method),
    steps: checkList(readings.map((r) => r.steps), method),
    notes: checkList(readings.map((r) => r.notes), method),
    serials: readings[0]?.serials ?? [],
  };
}

export type GuideSection = "dates" | "photo" | "signature" | "fee" | "sms" | "steps" | "documents";

const MIN_STEPS = 5;

/** What a guide still lacks, given the fee that applies. Facts that were found but not confirmed count as lacking. */
export function unverifiedSections(guide: Pick<ApplicationGuide, "photoSize" | "photoMaxKb" | "signatureSize" | "signatureMaxKb" | "sms" | "steps" | "documents">, fee: Fact<unknown> | null, datesConfirmed: boolean): GuideSection[] {
  const verified = (f: Fact<unknown> | null) => f?.state === "verified";
  const optional = (f: Fact<unknown> | null) => f === null || verified(f);
  const sections: [GuideSection, boolean][] = [
    ["dates", datesConfirmed],
    ["photo", verified(guide.photoSize) && optional(guide.photoMaxKb)],
    ["signature", verified(guide.signatureSize) && optional(guide.signatureMaxKb)],
    ["fee", verified(fee)],
    ["sms", verified(guide.sms)],
    ["steps", guide.steps.filter((s) => s.state === "verified").length >= MIN_STEPS],
    ["documents", guide.documents.some((d) => DOCUMENTS[d.kind].stage === "viva") && guide.documents.every((d) => d.state === "verified")],
  ];
  return sections.filter(([, ok]) => !ok).map(([name]) => name);
}

export function stateOf(unverified: GuideSection[]): GuideState {
  if (unverified.length === 0) return "verified";
  // Without steps, or with nothing firm about images or payment, there is no guide to speak of.
  const useful = !unverified.includes("steps") && (["photo", "signature", "fee", "sms"] as const).some((s) => !unverified.includes(s));
  return useful ? "partially_verified" : "needs_review";
}
