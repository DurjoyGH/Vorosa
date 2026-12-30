import { z } from "zod";
import { MESSAGE_MAX, TOPICS, type ContactValues, type ContactField, type Topic } from "@/lib/contact/fields";
import { toAsciiDigits } from "@/lib/text";

const NAME_MAX = 80;

/** Drops control and text-direction characters, which could disguise text; Bengali joiners and line breaks stay. */
const plain = (value: unknown) =>
  typeof value === "string" ? value.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, "").trim() : "";

const email = z.email().max(254);
const MOBILE = /^(?:\+?88)?01[3-9]\d{8}$/;

/** A valid e-mail address or Bangladeshi mobile number in its stored form, otherwise an empty string. */
function normalizeReplyTo(value: unknown): string {
  const text = toAsciiDigits(plain(value));
  const number = text.replace(/[\s-]/g, "");
  if (MOBILE.test(number)) return number;
  return email.safeParse(text).success ? text : "";
}

const schema = z.object({
  name: z.preprocess((v) => plain(v).replace(/\s+/g, " "), z.string().min(1, "আপনার নাম লিখুন।").max(NAME_MAX, "নামটি ৮০ অক্ষরের মধ্যে লিখুন।")),
  replyTo: z.preprocess(normalizeReplyTo, z.string().min(1, "সঠিক ইমেইল বা ১১ সংখ্যার মোবাইল নম্বর লিখুন, যেমন 01712345678।")),
  topic: z.enum(Object.keys(TOPICS) as [Topic, ...Topic[]], "একটি বিষয় বেছে নিন।"),
  message: z.preprocess(plain, z.string().min(10, "বার্তাটি আরেকটু বিস্তারিত লিখুন, অন্তত ১০ অক্ষর।").max(MESSAGE_MAX, "বার্তাটি ২০০০ অক্ষরের মধ্যে লিখুন।")),
});

export type ContactMessage = z.infer<typeof schema>;

export type ContactResult = { ok: true; message: ContactMessage } | { ok: false; errors: Partial<ContactValues>; values: ContactValues };

export function readValues(data: FormData): ContactValues {
  const text = (field: string) => { const v = data.get(field); return typeof v === "string" ? v : ""; };
  return { name: text("name"), replyTo: text("replyTo"), topic: text("topic"), message: text("message") };
}

export function readContactForm(data: FormData): ContactResult {
  const values = readValues(data);
  const parsed = schema.safeParse(values);
  if (parsed.success) return { ok: true, message: parsed.data };
  const errors: Partial<ContactValues> = {};
  for (const issue of parsed.error.issues) errors[issue.path[0] as ContactField] ??= issue.message;
  return { ok: false, errors, values };
}
