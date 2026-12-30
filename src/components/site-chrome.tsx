import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { Logo } from "@/components/logo";
import { SITE_NAME, SOURCE_NAME, SOURCE_URL, TAGLINE } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-card">
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link href="/" className="shrink-0" aria-label={`${SITE_NAME}, প্রথম পাতা`}>
          <Logo />
        </Link>
        <nav aria-label="প্রধান মেনু" className="flex items-center gap-1 text-base font-medium">
          <Link href="/jobs" className="flex min-h-11 items-center rounded-lg px-3 hover:bg-brand-soft">
            সব চাকরি
          </Link>
          <Link href="/#verification" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-brand-soft sm:flex">
            যেভাবে যাচাই হয়
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-card">
      <div className="shell grid gap-6 py-10 md:grid-cols-[1fr_2fr]">
        <div>
          <Logo />
          <p className="mt-2 text-muted">{TAGLINE}</p>
        </div>
        <div className="space-y-2 text-[0.95rem] text-muted">
          <p>
            তথ্যের উৎস:{" "}
            <ExternalLink href={SOURCE_URL} className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-4">
              {SOURCE_NAME}
            </ExternalLink>
          </p>
          <p>
            {SITE_NAME} কোনো সরকারি ওয়েবসাইট নয় এবং নিয়োগদাতা প্রতিষ্ঠান বা টেলিটকের সঙ্গে সম্পর্কিত নয়। যোগ্যতা স্বয়ংক্রিয়ভাবে যাচাই করা হয়, তাই আবেদনের আগে মূল
            বিজ্ঞপ্তি দেখে নিন। এই সাইটে আবেদনের জন্য কোনো টাকা নেওয়া হয় না।
          </p>
        </div>
      </div>
    </footer>
  );
}
