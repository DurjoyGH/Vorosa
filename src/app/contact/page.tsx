import { Building2, MessageSquareWarning, ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import { ContactForm } from "@/app/contact/contact-form";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "যোগাযোগ",
  description: `ভুল তথ্য জানাতে, পরামর্শ দিতে বা প্রশ্ন করতে ${SITE_NAME}কে লিখুন।`,
  alternates: { canonical: "/contact" },
};

const NOTES = [
  { icon: MessageSquareWarning, title: "ভুল তথ্য জানাচ্ছেন?", text: "পদ ও প্রতিষ্ঠানের নাম, অথবা চাকরির পাতার লিংকটি বার্তায় দিন। কোন তথ্যটি ভুল, সেটিও লিখুন।" },
  { icon: ShieldAlert, title: "গোপন তথ্য দেবেন না", text: "পাসওয়ার্ড, PIN, আবেদনের User ID বা জাতীয় পরিচয়পত্র নম্বর লিখবেন না। আমরা কখনো এগুলো চাই না, টাকাও চাই না।" },
  { icon: Building2, title: "আবেদন নিয়ে সমস্যা?", text: "ফরম জমা, ফি বা প্রবেশপত্রের সমস্যার সমাধান দিতে পারে শুধু নিয়োগদাতা প্রতিষ্ঠান। যোগাযোগের উপায় মূল বিজ্ঞপ্তিতে দেখুন।" },
];

export default function ContactPage() {
  return (
    <div className="shell pt-8">
      <h1 className="text-3xl font-bold sm:text-4xl">যোগাযোগ</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">ভুল তথ্য জানাতে, পরামর্শ দিতে বা কিছু জিজ্ঞেস করতে আমাদের লিখুন।</p>
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] xl:gap-12">
        <ContactForm />
        <aside aria-label="লেখার আগে" className="space-y-6">
          {NOTES.map(({ icon: Icon, title, text }) => (
            <section key={title} className="flex gap-3">
              <Icon className="mt-0.5 size-6 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold">{title}</h2>
                <p className="mt-1 text-muted">{text}</p>
              </div>
            </section>
          ))}
        </aside>
      </div>
    </div>
  );
}
