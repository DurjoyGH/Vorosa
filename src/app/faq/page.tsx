import type { Metadata } from "next";
import Link from "next/link";
import { FaqList } from "@/components/faq-list";

export const metadata: Metadata = {
  title: "সাধারণ প্রশ্ন",
  description: "যোগ্যতা, আবেদন ফি, কাগজপত্র ও টেলিটকের মাধ্যমে আবেদন নিয়ে সাধারণ প্রশ্নের সহজ উত্তর।",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  return (
    <div className="shell pt-8">
      <h1 className="text-3xl font-bold sm:text-4xl">সাধারণ প্রশ্ন</h1>
      <p className="mt-2 text-lg text-muted">যোগ্যতা, ফি, কাগজপত্র ও আবেদন নিয়ে সবচেয়ে বেশি জানতে চাওয়া বিষয়গুলো।</p>
      <div className="mt-8">
        <FaqList headingLevel="h2" twoColumns />
      </div>
      <p className="mt-8">
        উত্তর পাননি?{" "}
        <Link href="/contact" className="font-medium text-brand underline underline-offset-4">
          আমাদের লিখুন
        </Link>
        ।
      </p>
    </div>
  );
}
