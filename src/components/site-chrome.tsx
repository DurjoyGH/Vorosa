import Link from "next/link";
import { ExternalLink } from "@/components/external-link";
import { Logo } from "@/components/logo";
import { SITE_NAME, SOURCE_NAME, SOURCE_URL, TAGLINE } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-card">
      <div className="shell flex h-16 items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="flex min-h-11 shrink-0 items-center" aria-label={`${SITE_NAME}, প্রথম পাতা`}>
          <Logo />
        </Link>
        <nav aria-label="প্রধান মেনু" className="flex items-center text-base font-medium sm:gap-1">
          <Link href="/jobs" className="flex min-h-11 items-center rounded-lg px-2 hover:bg-brand-soft sm:px-3">
            সব চাকরি
          </Link>
          <Link href="/#verification" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-brand-soft sm:flex">
            যেভাবে যাচাই হয়
          </Link>
          <Link href="/contact" className="flex min-h-11 items-center rounded-lg px-2 hover:bg-brand-soft sm:px-3">
            যোগাযোগ
          </Link>
        </nav>
      </div>
    </header>
  );
}

const FOOTER_LINKS = [
  ["/about", "আমাদের সম্পর্কে"],
  ["/contact", "যোগাযোগ"],
  ["/privacy", "গোপনীয়তা নীতি"],
  ["/terms", "ব্যবহারের শর্তাবলি"],
] as const;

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
      <nav aria-label="সাইটের তথ্য" className="shell border-t border-line py-3">
        <ul className="grid grid-cols-2 sm:flex sm:flex-wrap sm:gap-x-6">
          {FOOTER_LINKS.map(([href, text]) => (
            <li key={href}>
              <Link href={href} className="flex min-h-11 items-center font-medium text-brand underline-offset-4 hover:underline">
                {text}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
