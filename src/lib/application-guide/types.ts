/** How far a guide, or one part of it, can be trusted. */
export type GuideState = "verified" | "partially_verified" | "needs_review";
export type FactState = "verified" | "needs_review";

/** One line as read from a page, with the reading confidence from 0 to 100 (100 for a text layer). */
export type ReadLine = [text: string, confidence: number];

/** A page of a circular. A scanned page that holds instructions is read twice; a text layer once. */
export interface InstructionPage {
  page: number;
  readings: ReadLine[][];
}

/** Something found in one reading. */
export interface Finding<T> {
  value: T;
  page: number;
  confidence: number;
}

/**
 * A checked value. `value` is null whenever the state is `needs_review`, so an uncertain fee,
 * code or size cannot be shown by mistake. A fact that is null itself was not found at all.
 */
export interface Fact<T> {
  value: T | null;
  state: FactState;
  page: number;
  confidence: number;
}

export interface ImageSize {
  width: number;
  height: number;
}

export interface FeeTier {
  /** `reduced` is the lower fee for candidates from the groups the circular names. */
  group: "general" | "reduced";
  /** Posts the fee applies to: all, or ranges of serial numbers or pay grades. */
  scope: "all" | "serial" | "grade";
  ranges: [from: number, to: number][];
  /** Null when the circular states only the total. */
  fee: number | null;
  charge: number | null;
  total: number;
}

export interface SmsPayment {
  code: string;
  number: string;
}

export const DOCUMENT_KINDS = [
  "photo", "signature", "active_mobile", "teletalk_mobile", "employer_permission",
  "form_details", "highest_education", "quota_choice", "declaration",
  "applicant_copy", "user_id", "password", "admit_card",
  "education_certificates", "identity", "nid", "birth_certificate", "citizenship", "character", "attested_copies", "exam_photos",
  "viva_applicant_copy", "viva_admit_card", "experience", "computer_certificate", "driving_licence", "employer_noc", "quota_freedom_fighter", "quota_other", "orphan",
] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export const STEP_KINDS = [
  "open_site", "fill_form", "upload_images", "check_details", "preview", "submit", "applicant_copy", "first_sms", "second_sms", "payment_confirmed", "keep_credentials", "admit_card",
] as const;
export type StepKind = (typeof STEP_KINDS)[number];

export const NOTE_KINDS = [
  "unpaid_not_accepted", "no_change_after_payment", "reapply_before_payment", "one_post_only", "non_refundable", "keep_mobile_on", "admit_card_notice", "recover_by_sms", "apply_early", "false_information", "helpline",
] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export interface ListedItem<K> {
  kind: K;
  state: FactState;
  page: number;
  confidence: number;
}

/** Everything one reading of the circular says about applying. */
export interface GuideReading {
  hosts: string[];
  opensAt: Finding<string> | null;
  closesAt: Finding<string> | null;
  payWithinHours: Finding<number> | null;
  photoSize: Finding<ImageSize> | null;
  photoMaxKb: Finding<number> | null;
  signatureSize: Finding<ImageSize> | null;
  signatureMaxKb: Finding<number> | null;
  imageFormat: Finding<string> | null;
  fees: Finding<FeeTier>[];
  /** A page where a fee is stated in a form that could not be read safely. */
  unclearFeePage: number | null;
  sms: Finding<SmsPayment> | null;
  documents: Finding<DocumentKind>[];
  steps: Finding<StepKind>[];
  notes: Finding<NoteKind>[];
  /** Pages that mention a subject, whether or not its value could be read. */
  mentioned: Partial<Record<"dates" | "size" | "kb" | "fee" | "sms", number>>;
  /** Serial numbers printed beside the title they were matched to. */
  serials: number[];
}

/** Application instructions of one circular, shared by all of its posts. */
export interface ApplicationGuide {
  version: number;
  method: "text" | "ocr";
  state: GuideState;
  /** Mean confidence of the pages used; null for a text layer. */
  confidence: number | null;
  /** Application hosts named in the circular, used to notice a circular that belongs elsewhere. */
  hosts: string[];
  opensAt: Fact<string> | null;
  closesAt: Fact<string> | null;
  payWithinHours: Fact<number> | null;
  photoSize: Fact<ImageSize> | null;
  photoMaxKb: Fact<number> | null;
  signatureSize: Fact<ImageSize> | null;
  signatureMaxKb: Fact<number> | null;
  imageFormat: Fact<string> | null;
  fees: Fact<FeeTier>[];
  /** False when some fee statement was unclear, so an "all posts" fee may have exceptions. */
  feesComplete: boolean;
  sms: Fact<SmsPayment> | null;
  documents: ListedItem<DocumentKind>[];
  steps: ListedItem<StepKind>[];
  notes: ListedItem<NoteKind>[];
  serials: number[];
  /** Pages the guide was read from. */
  pages: number[];
  createdAt: Date;
}
