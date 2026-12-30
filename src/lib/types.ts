import type { ObjectId } from "mongodb";
import type { ApplicationGuide, InstructionPage } from "@/lib/application-guide/types";

export type EligibilityStatus = "eligible" | "not_eligible" | "needs_review";

/** Ordered from lowest to highest; see `eligibility/rules.ts`. */
export type EducationLevel = "class8" | "ssc" | "hsc" | "diploma" | "bachelor" | "master";

export type AdditionalRequirement =
  | "computer"
  | "typing"
  | "driving_licence"
  | "trade_certificate"
  | "science_group"
  | "commerce_group"
  | "experience";

export type EligibilityReason =
  | "matched_rule"
  | "scanned_circular"
  | "legacy_font"
  | "no_circular"
  | "circular_unreadable"
  | "no_position_table"
  | "position_not_matched"
  | "no_education_found"
  | "conflicting_education"
  | "ocr_uncertain"
  | "circular_mismatch"
  | "pending";

export type JobStatus = "active" | "expired" | "withdrawn";

/** One word read from a scan and the engine's confidence in it, 0 to 100. */
export type OcrWordReading = [text: string, confidence: number];

/** How well a scanned post's requirement was read. */
export interface OcrEvidence {
  first: OcrWordReading[];
  /** The same cell read again at another scale; null when that was not done. */
  second: OcrWordReading[] | null;
  /** Share of the cell's ink that no recognised word covers. */
  unread: number;
  /** False when the row may continue on a page that could not be read. */
  complete: boolean;
}

/** One post (table row) inside a circular. */
export interface CircularPosition {
  serial: number;
  title: string;
  vacancy: number | null;
  /** Vacancies per office, when one post's row is divided between several. */
  vacancyParts?: number[];
  grade: number | null;
  payMin: number | null;
  payMax: number | null;
  /** Text of the education cell, exactly as extracted (may be garbled by the PDF's fonts). */
  educationText: string;
  /** Text of every other cell, used to spot contradicting requirements. */
  otherText: string;
  /** Present only when the row was read from a scan. */
  ocr?: OcrEvidence;
}

/** Fields known from a source listing, before details and circular are read. */
export interface NormalizedListing {
  source: string;
  sourceJobId: string;
  title: string;
  titleBn: string | null;
  organization: string;
  organizationBn: string | null;
  organizationShort: string | null;
  organizationId: string | null;
  vacancy: number | null;
  location: string | null;
  publishedAt: Date | null;
  deadline: Date | null;
  applicationUrl: string | null;
  jobDetailsUrl: string | null;
  /** Hash of the meaningful listing fields; changes trigger reprocessing. */
  listingHash: string;
}

export interface JobDetails {
  ageMin: number | null;
  ageMax: number | null;
  advertisementNo: string | null;
  circularUrl: string | null;
}

export interface EligibilityResult {
  status: EligibilityStatus;
  reason: EligibilityReason;
  minimumEducation: EducationLevel | null;
  levels: EducationLevel[];
  additionalRequirements: AdditionalRequirement[];
  position: CircularPosition | null;
}

export interface JobDoc extends NormalizedListing, JobDetails {
  _id: ObjectId;
  salaryMin: number | null;
  salaryMax: number | null;
  grade: number | null;
  minimumEducation: EducationLevel | null;
  educationRequirements: EducationLevel[];
  additionalRequirements: AdditionalRequirement[];
  /** The matched circular row, kept as evidence for the classification. */
  position: CircularPosition | null;
  eligibilityStatus: EligibilityStatus;
  eligibilityReason: EligibilityReason;
  /** Where the requirement was read from; null when nothing could be read. */
  extraction: "text" | "ocr" | null;
  ocrConfidence: number | null;
  classifierVersion: number;
  /** Set when the source reposted the same vacancy under another id. */
  duplicateOf: string | null;
  fingerprint: string;
  status: JobStatus;
  collectedAt: Date;
  lastUpdatedAt: Date;
  lastSeenAt: Date;
  detailsCheckedAt: Date | null;
  processing: { state: "pending" | "done"; attempts: number; nextAttemptAt: Date; lastError: string | null };
}

export interface OcrCell {
  words: OcrWordReading[];
  second: OcrWordReading[] | null;
  unread: number;
}

/** A scanned page's table: rows of cells, each a list of ruled parts. */
export interface OcrPage {
  rows: { cells: OcrCell[][]; nearBottom: boolean }[];
}

export interface CircularOcr {
  version: number;
  /** `failed` after repeated errors; the posts then stay in review. */
  state: "pending" | "done" | "failed";
  /** Pages read so far, so an interrupted reading resumes where it stopped. Emptied when done. */
  pages: (OcrPage | null)[];
  attempts: number;
}

/** Cached extraction result, so an unchanged circular is never downloaded twice. */
export interface CircularDoc {
  _id: string;
  source: string;
  urls: string[];
  /** Organisation + advertisement number + byte size: identifies re-uploads of one file. */
  reuseKey: string | null;
  bytes: number;
  textKind: "text" | "scanned" | "legacy_font" | "unreadable";
  positions: CircularPosition[];
  /** Organisations whose posts point to this file; more than one means the source mixed files up. */
  organizations: string[];
  /** Progress of reading a scan. Null when the text layer already gave the posts. */
  ocr: CircularOcr | null;
  /** How to apply, shared by all posts of the circular. Missing until it was built. */
  guide?: ApplicationGuide;
  extractorVersion: number;
  extractedAt: Date;
}

/** The circular's page text, kept so that better rules can rebuild a guide without reading the file again. */
export interface CircularTextDoc {
  /** The circular's id: the hash of its file. */
  _id: string;
  version: number;
  method: "text" | "ocr";
  /** `failed` after repeated errors; the guide then asks for a review. */
  state: "pending" | "done" | "failed";
  /** Pages read so far, so an interrupted reading resumes where it stopped. */
  pages: InstructionPage[];
  pageCount: number | null;
  attempts: number;
}

export interface CollectionLogDoc {
  _id?: ObjectId;
  source: string;
  trigger: "cron" | "cli";
  startedAt: Date;
  completedAt: Date | null;
  totalFetched: number;
  totalInserted: number;
  totalUpdated: number;
  totalSkipped: number;
  totalInvalid: number;
  totalProcessed: number;
  totalEligible: number;
  totalRejected: number;
  totalNeedsReview: number;
  totalFailed: number;
  totalExpired: number;
  /** Scanned circulars finished by OCR in this run, and those still waiting. */
  scansRead: number;
  scansRemaining: number;
  /** Application guides built in this run, and circulars still waiting for one. */
  guidesBuilt: number;
  guidesRemaining: number;
  remaining: number;
  status: "running" | "success" | "partial" | "failed";
  errors: { stage: string; sourceJobId?: string; message: string }[];
}
