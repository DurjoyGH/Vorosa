import type { AdditionalRequirement, EducationLevel } from "@/lib/types";
import { daysLeft, isExpired } from "@/lib/dates";

const TIME_ZONE = "Asia/Dhaka";
const integer = new Intl.NumberFormat("bn-BD");
const dateParts = new Intl.DateTimeFormat("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" });

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

const parts = (date: Date) => Object.fromEntries(dateParts.formatToParts(date).map((p) => [p.type, Number(p.value)])) as Record<"day" | "month" | "year" | "hour" | "minute", number>;

export const bnDigits = (value: string | number) => String(value).replace(/\d/g, (d) => String.fromCharCode(0x09e6 + Number(d)));
export const bnNumber = (value: number) => integer.format(value);

export function bnDate(date: Date): string {
  const p = parts(date);
  return `${bnDigits(p.day)} ${MONTHS[p.month - 1]} ${bnDigits(p.year)}`;
}

export function bnTime(date: Date): string {
  const { hour, minute } = parts(date);
  const period = hour < 4 ? "রাত" : hour < 6 ? "ভোর" : hour < 12 ? "সকাল" : hour < 15 ? "দুপুর" : hour < 18 ? "বিকাল" : hour < 20 ? "সন্ধ্যা" : "রাত";
  return `${period} ${bnDigits(hour % 12 || 12)}:${bnDigits(String(minute).padStart(2, "0"))}`;
}

export function deadlineLabel(deadline: Date | null, now: Date): string {
  if (!deadline) return "সময়সীমা উল্লেখ নেই";
  if (isExpired(deadline, now)) return "সময় শেষ";
  const days = daysLeft(deadline, now);
  if (days === 0) return "আজই শেষ দিন";
  if (days === 1) return "আগামীকাল শেষ";
  return `${bnNumber(days)} দিন বাকি`;
}

export const EDUCATION_LABEL: Record<EducationLevel, string> = {
  class8: "জেএসসি / অষ্টম শ্রেণি",
  ssc: "এসএসসি বা সমমান",
  hsc: "এইচএসসি বা সমমান",
  diploma: "ডিপ্লোমা",
  bachelor: "স্নাতক",
  master: "স্নাতকোত্তর",
};

export const REQUIREMENT_LABEL: Record<AdditionalRequirement, string> = {
  computer: "কম্পিউটার চালনার দক্ষতা বা প্রশিক্ষণ",
  typing: "টাইপিং / মুদ্রাক্ষরে নির্ধারিত গতি",
  driving_licence: "বৈধ ড্রাইভিং লাইসেন্স",
  trade_certificate: "সংশ্লিষ্ট বিষয়ে ট্রেড সনদ",
  science_group: "বিজ্ঞান বিভাগ থেকে উত্তীর্ণ",
  commerce_group: "বাণিজ্য বিভাগ থেকে উত্তীর্ণ",
  experience: "কাজের অভিজ্ঞতা",
};
