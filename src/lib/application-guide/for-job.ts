import { daysLeft } from "@/lib/dates";
import type { ApplicationGuide, Fact, FeeTier, GuideState, ImageSize, ListedItem, DocumentKind, NoteKind, SmsPayment, StepKind } from "./types";
import { type GuideSection, stateOf, unverifiedSections } from "./validate-guide";

/** What the guide needs to know about one post. */
export interface GuideJob {
  applicationUrl: string | null;
  deadline: Date | null;
  grade: number | null;
  /** The post's serial number in the circular. */
  serial: number | null;
}

/** The guide as shown for one post: shared instructions plus the fee of that post. */
export interface JobGuide {
  state: GuideState;
  unverified: GuideSection[];
  scanDerived: boolean;
  confidence: number | null;
  pages: number[];
  /** The circular names another office's application site, so it may belong to other posts. */
  siteConflict: boolean;
  opensAt: Fact<string> | null;
  closesAt: Fact<string> | null;
  /** The circular and the job listing give different closing days. */
  deadlineConflict: boolean;
  payWithinHours: Fact<number> | null;
  photoSize: Fact<ImageSize> | null;
  photoMaxKb: Fact<number> | null;
  signatureSize: Fact<ImageSize> | null;
  signatureMaxKb: Fact<number> | null;
  imageFormat: Fact<string> | null;
  fee: Fact<FeeTier> | null;
  reducedFee: Fact<FeeTier> | null;
  /** All general fees, offered when it is not certain which one applies to this post. */
  feeOptions: FeeTier[];
  sms: Fact<SmsPayment> | null;
  documents: ListedItem<DocumentKind>[];
  steps: ListedItem<StepKind>[];
  notes: ListedItem<NoteKind>[];
}

const within = (ranges: FeeTier["ranges"], n: number) => ranges.some(([from, to]) => n >= from && n <= to);

/**
 * What government posts of a pay grade usually cost to apply for. Never shown: it only serves to
 * hold back a fee that does not fit the post, because then a range may have been misread.
 */
const usualFee = (grade: number) => (grade >= 17 ? 50 : grade >= 13 ? 100 : grade >= 11 ? 150 : grade === 10 ? 200 : null);
const CHARGE_LIMIT = 0.2;

/** Whether a fee fits a grade; null when there is nothing to compare. */
function fitsGrade(tier: FeeTier, grade: number | null): boolean | null {
  const usual = grade === null ? null : usualFee(grade);
  if (usual === null) return null;
  return tier.fee === null ? tier.total >= usual && tier.total <= usual * (1 + CHARGE_LIMIT) : tier.fee === usual;
}

/** Finds the general fee for a post. Null value when the circular's fees cannot be tied to it safely. */
function feeFor(guide: ApplicationGuide, job: GuideJob): Fact<FeeTier> | null {
  const general = guide.fees.filter((f) => f.value?.group === "general");
  // Rows are counted in a scan, so the serial needs proof: the number beside the title, or a grade that points to the same fee.
  const certain = guide.method === "text" || guide.serials.includes(job.serial ?? 0);
  const byGrade = general.filter((f) => fitsGrade(f.value!, job.grade));
  const own = general.filter((f) => {
    const { scope, ranges } = f.value!;
    if (scope === "grade") return job.grade !== null && within(ranges, job.grade);
    return scope === "serial" && job.serial !== null && within(ranges, job.serial) && (certain || (byGrade.length === 1 && byGrade[0] === f));
  });
  const page = general[0]?.page ?? guide.fees[0]?.page ?? guide.sms?.page;
  const unknown: Fact<FeeTier> | null = page === undefined ? null : { value: null, state: "needs_review", page, confidence: 0 };
  const everyone = own.length === 0 && general.length === 1 && general[0]!.value!.scope === "all" && guide.feesComplete;
  const fee = own.length === 1 ? own[0]! : everyone ? general[0]! : null;
  if (!fee) return unknown;
  const fits = fitsGrade(fee.value!, job.grade);
  // The end of a scanned range is only certain when its neighbours were read too, or the grade confirms it.
  return fits === false || (fits === null && guide.method === "ocr" && !guide.feesComplete) ? unknown : fee;
}

const hostOf = (url: string | null) => (url ? (/^https?:\/\/([a-z0-9-]+)\.teletalk\.com\.bd/i.exec(url)?.[1]?.toLowerCase() ?? null) : null);

/** OCR often reads "c" as "e" and glues the slash before the name to it, as in "ydefeni" for "/dcfeni". */
const foldHost = (host: string) => host.toLowerCase().replaceAll("e", "c");

/** Selects from a circular's guide what applies to one of its posts, and judges the result. */
export function guideForJob(guide: ApplicationGuide, job: GuideJob): JobGuide {
  const host = hostOf(job.applicationUrl);
  const named = [...guide.hosts, ...(guide.sms?.value ? [guide.sms.value.code] : [])];
  const siteConflict = host !== null && named.length > 0 && !named.some((h) => foldHost(h).endsWith(foldHost(host)));
  const closing = guide.closesAt?.value ? new Date(guide.closesAt.value) : null;
  const deadlineConflict = closing !== null && job.deadline !== null && daysLeft(closing, job.deadline) !== 0;
  const base = {
    scanDerived: guide.method === "ocr", confidence: guide.confidence, pages: guide.pages, siteConflict, deadlineConflict,
  };
  if (siteConflict) {
    return {
      ...base, state: "needs_review", unverified: ["dates", "photo", "signature", "fee", "sms", "steps", "documents"],
      opensAt: null, closesAt: null, payWithinHours: null, photoSize: null, photoMaxKb: null, signatureSize: null, signatureMaxKb: null, imageFormat: null,
      fee: null, reducedFee: null, feeOptions: [], sms: null, documents: [], steps: [], notes: [],
    };
  }
  const fee = feeFor(guide, job);
  const unverified = unverifiedSections(guide, fee, !deadlineConflict && closing !== null);
  return {
    ...base,
    state: stateOf(unverified),
    unverified,
    opensAt: guide.opensAt, closesAt: guide.closesAt, payWithinHours: guide.payWithinHours,
    photoSize: guide.photoSize, photoMaxKb: guide.photoMaxKb, signatureSize: guide.signatureSize, signatureMaxKb: guide.signatureMaxKb, imageFormat: guide.imageFormat,
    fee,
    reducedFee: guide.fees.find((f) => f.value?.group === "reduced") ?? null,
    feeOptions: fee?.value || !guide.feesComplete ? [] : guide.fees.flatMap((f) => (f.value?.group === "general" ? [f.value] : [])),
    sms: guide.sms,
    documents: guide.documents, steps: guide.steps, notes: guide.notes,
  };
}
