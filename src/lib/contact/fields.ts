/** What the form in the browser needs to know; kept apart from the validation code, which only the server runs. */
export const TOPICS = {
  wrong_info: "ভুল তথ্য জানাতে চাই",
  site_problem: "সাইট ব্যবহারে সমস্যা",
  suggestion: "পরামর্শ বা মতামত",
  privacy: "ব্যক্তিগত তথ্য বা গোপনীয়তা",
  other: "অন্য বিষয়",
} as const;
export type Topic = keyof typeof TOPICS;

export const MESSAGE_MAX = 2000;

export const FIELDS = ["name", "replyTo", "topic", "message"] as const;
export type ContactField = (typeof FIELDS)[number];
export type ContactValues = Record<ContactField, string>;

export interface ContactState {
  status: "idle" | "invalid" | "limited" | "failed" | "sent";
  errors: Partial<ContactValues>;
  /** What the visitor typed, so that nothing is lost when sending fails. */
  values: ContactValues;
}

export const EMPTY_STATE: ContactState = { status: "idle", errors: {}, values: { name: "", replyTo: "", topic: "", message: "" } };
/** Hidden from people; programs that fill in every field reveal themselves by it. */
export const TRAP_FIELD = "bharosha_note";
