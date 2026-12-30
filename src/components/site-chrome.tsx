import { Heart } from "lucide-react";
import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { Logo } from "@/components/logo";
import { SiteNav } from "@/components/site-nav";
import { bnDigits } from "@/lib/format";
import { SITE_NAME, SOURCE_NAME, SOURCE_URL, TAGLINE } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="relative z-30 border-b border-line bg-card">
      <div className="shell flex min-h-18 items-center justify-between gap-4">
        <Link href="/" className="flex min-h-11 shrink-0 flex-col items-start justify-center">
          <Logo />
          <span className="mt-0.5 hidden text-xs font-medium text-muted xl:block">{TAGLINE}</span>
        </Link>
        <SiteNav />
      </div>
    </header>
  );
}

const FOOTER_LINKS = [
  ["/about", "আমাদের সম্পর্কে"],
  ["/#guide-preview", "সহজ আবেদন গাইড"],
  ["/faq", "সাধারণ প্রশ্ন"],
  ["/privacy", "গোপনীয়তা নীতি"],
  ["/terms", "ব্যবহারের শর্তাবলি"],
  ["/contact", "যোগাযোগ"],
] as const;

export function SiteFooter() {
  return (
    <footer className="on-dark bg-brand-deep text-white">
      <div className="shell grid gap-x-16 gap-y-6 py-10 lg:grid-cols-[auto_1fr]">
        <div>
          <Logo onDark className="h-11 w-auto" />
          <p className="mt-2 font-medium">{TAGLINE}</p>
        </div>
        <div className="min-w-0">
          <nav aria-label="সাইটের তথ্য">
            <ul className="grid grid-cols-2 gap-x-6 sm:flex sm:flex-wrap lg:justify-end">
              {FOOTER_LINKS.map(([href, text]) => (
                <li key={href}>
                  <Link href={href} className="flex min-h-11 items-center font-medium underline-offset-4 hover:underline">
                    {text}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-3 text-[0.95rem] text-white/85 lg:text-right">
            মূল উৎস:{" "}
            <ExternalLink href={SOURCE_URL} className="inline-flex items-center gap-1 font-medium text-white underline underline-offset-4">
              {SOURCE_NAME}
            </ExternalLink>
          </p>
        </div>
        <p className="max-w-4xl text-[0.95rem] text-white/85 lg:col-span-2">
          {SITE_NAME} কোনো সরকারি ওয়েবসাইট নয় এবং নিয়োগদাতা প্রতিষ্ঠান বা টেলিটকের সঙ্গে সম্পর্কিত নয়। যোগ্যতা স্বয়ংক্রিয়ভাবে যাচাই করা হয়, তাই আবেদনের আগে মূল বিজ্ঞপ্তি
          দেখে নিন। এই সাইটে আবেদনের জন্য কোনো টাকা নেওয়া হয় না।
        </p>
      </div>
      <div className="border-t border-white/20">
        <div className="shell flex flex-wrap justify-between gap-x-6 gap-y-1 py-4 text-[0.95rem]">
          <p>
            © {bnDigits(new Date().getFullYear())} {SITE_NAME}। সর্বস্বত্ব সংরক্ষিত।
          </p>
          <p className="flex items-center gap-1.5">
            একটি বাংলাদেশি উদ্যোগ <Heart className="size-4 fill-accent text-accent" aria-hidden="true" />
          </p>
        </div>
      </div>
    </footer>
  );
}
