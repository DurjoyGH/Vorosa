import {
  ArrowRight, BadgeCheck, BookOpen, Briefcase, CalendarDays, CircleCheck, CircleQuestionMark, ClockAlert, FileText, GraduationCap, Landmark, LayoutGrid, Megaphone, RefreshCw, School, Search, Send,
  ShieldCheck, Sparkles, Star, ThumbsUp, Zap, type LucideIcon,
} from "lucide-react";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import heroPicture from "@/assets/hero.jpg";
import memorialPicture from "@/assets/memorial.jpg";
import { ExternalLink } from "@/components/external-link";
import { FaqList } from "@/components/faq-list";
import { GuideArt } from "@/components/home/guide-art";
import { CountUp } from "@/components/motion/count-up";
import { Drift } from "@/components/motion/drift";
import { Reveal } from "@/components/motion/reveal";
import { Skeleton } from "@/components/skeleton";
import { bnDate, bnNumber, bnTime } from "@/lib/format";
import type { JobStats, PublicJob } from "@/lib/jobs/queries";
import { SITE_NAME, SOURCE_NAME, SOURCE_URL, TAGLINE } from "@/lib/site";

const cta = "btn bg-accent text-ink hover:bg-accent-soft";

/** Heading of a landing page section: icon, title and, at the end of the line, where to see more. */
export function SectionHeading({ id, icon: Icon, children, more }: { id: string; icon: LucideIcon; children: ReactNode; more?: { href: string; text: string } }) {
  return (
    <Reveal className="mb-4 flex flex-wrap items-center justify-between gap-x-6">
      <h2 id={id} className="flex items-center gap-2.5 text-2xl font-bold">
        <Icon className="size-7 shrink-0 text-brand" aria-hidden="true" /> {children}
      </h2>
      {more && (
        <Link href={more.href} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-brand underline-offset-4 hover:underline">
          {more.text} <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      )}
    </Reveal>
  );
}

// Sections with data from the database can also be drawn without it. That is their loading state: the same frame, with only the unknown parts grey.

export function Hero() {
  return (
    // Together with the header it fills the first screen exactly.
    <section className="on-dark relative flex min-h-[calc(100svh-4.5rem-1px)] flex-col overflow-hidden bg-brand-deep text-white">
      {/* On phones it comes first and takes the space the text leaves; behind the text where there is room beside it. */}
      <div className="relative min-h-60 grow overflow-hidden sm:min-h-80 wide:absolute wide:inset-0">
        <Drift className="absolute inset-0 wide:left-[14%]">
          <Image src={heroPicture} alt="" fill preload fetchPriority="high" sizes="(min-width: 64rem) 110vw, 170vw" className="animate-settle object-cover object-[100%_40%] wide:object-[100%_35%]" />
        </Drift>
        {/* Outside the moving picture, so that its edge always melts into the green. Solid as far as the picture is moved aside for the search box. */}
        <div className="absolute inset-0 bg-linear-to-t from-brand-deep to-transparent to-25% wide:bg-linear-to-r wide:from-brand-deep wide:from-15% wide:via-brand-deep/65 wide:via-42% wide:to-60%" />
      </div>
      <div className="shell relative z-10 flex flex-col justify-center pt-3 pb-6 sm:pt-5 sm:pb-10 wide:grow wide:py-16">
        <h1 className="text-4xl leading-[1.2] font-bold sm:text-5xl wide:text-[clamp(3rem,4.6vw,5.5rem)]">
          {TAGLINE.split(/(?<=,) /).map((phrase, line) => (
            <span key={phrase} className="block animate-rise" style={{ animationDelay: `${line * 0.12}s` }}>
              {phrase.split(SITE_NAME).flatMap((part, i) => (i === 0 ? [part] : [<span key={i} className="text-accent">{SITE_NAME}</span>, part]))}{" "}
            </span>
          ))}
        </h1>
        <p className="mt-4 max-w-md animate-rise text-lg [animation-delay:0.36s] 2xl:max-w-lg 2xl:text-xl">এইচএসসি বা তার কম যোগ্যতার সরকারি চাকরি খুঁজুন, সহজে আবেদন করুন, আর এগিয়ে যান আপনার স্বপ্নের পথে।</p>
        <Form action="/jobs" role="search" className="mt-6 flex max-w-xl animate-rise flex-col gap-2.5 [animation-delay:0.46s] sm:flex-row">
          <label htmlFor="hero-search" className="sr-only">
            পদ বা প্রতিষ্ঠানের নাম
          </label>
          <span className="relative grow">
            <Search className="pointer-events-none absolute top-3.5 left-3.5 size-5 text-brand" aria-hidden="true" />
            <input id="hero-search" type="search" name="q" maxLength={100} placeholder="যেমন: অফিস সহায়ক, হিসাব সহকারী" className="field border-white pl-11" />
          </span>
          <button type="submit" className={`${cta} shrink-0`}>
            চাকরি খুঁজুন <ArrowRight className="size-5" aria-hidden="true" />
          </button>
        </Form>
        <Link href="/jobs" className="mt-2 inline-flex min-h-11 animate-rise items-center gap-1.5 self-start font-semibold underline underline-offset-4 [animation-delay:0.56s]">
          সব চাকরি দেখুন
        </Link>
      </div>
    </section>
  );
}

export function Statistics({ stats }: { stats?: JobStats }) {
  const figures: [LucideIcon, string, number | undefined, string?][] = [
    [Briefcase, "মোট চাকরি", stats?.openEligible],
    [CalendarDays, "আবেদন চলছে", stats?.applyingNow],
    [Star, "নতুন চাকরি", stats?.publishedThisWeek, "fill-accent text-accent"],
    [GraduationCap, "এইচএসসি যোগ্যতার চাকরি", stats?.byEducation.hsc],
  ];
  return (
    <section aria-labelledby="statistics" aria-busy={!stats} className="shell mt-5">
      <h2 id="statistics" className="sr-only">
        এখনকার হিসাব
      </h2>
      <ul className="grid grid-cols-2 gap-y-6 rounded-xl border border-line bg-brand-soft/60 py-5 lg:grid-cols-4">
        {figures.map(([Icon, label, value, tone = "text-brand"], i) => (
          <Reveal as="li" order={i} key={label} className="relative flex flex-col items-center gap-x-4 gap-y-1 px-3 text-center not-last:after:absolute not-last:after:inset-y-1 not-last:after:right-0 not-last:after:w-px not-last:after:bg-brand/30 max-lg:nth-2:after:hidden sm:flex-row sm:justify-center sm:text-left">
            <Icon className={`size-10 shrink-0 ${tone}`} strokeWidth={1.75} aria-hidden="true" />
            <p>
              <span className="block leading-snug font-medium">{label}</span>
              <strong className="block text-3xl leading-tight font-bold text-brand">{value === undefined ? <Skeleton className="my-1 h-7 w-14 max-sm:mx-auto" /> : <CountUp value={value} />}</strong>
            </p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

/** A count, or its place while the numbers are loading. */
const Count = ({ value }: { value?: number }) => (value === undefined ? <Skeleton className="mx-auto my-0.5 h-5 w-10" /> : <>{bnNumber(value)}টি</>);

export function Categories({ stats }: { stats?: JobStats }) {
  const categories: [href: string, icon: LucideIcon, title: string, count: number | undefined, tone?: string][] = [
    ["/jobs", Landmark, "সরকারি চাকরি", stats?.openEligible],
    ["/jobs?published=7", Sparkles, "নতুন চাকরি", stats?.publishedThisWeek, "text-accent"],
    ["/jobs?deadline=7&sort=deadline", ClockAlert, "শেষ সময় কাছাকাছি", stats?.closingThisWeek],
    ["/jobs?education=ssc", GraduationCap, "এসএসসি যোগ্যতা", stats?.byEducation.ssc],
    ["/jobs?education=class8", School, "অষ্টম শ্রেণি যোগ্যতা", stats?.byEducation.class8],
  ];
  return (
    <section aria-labelledby="categories" aria-busy={!stats}>
      <SectionHeading id="categories" icon={LayoutGrid} more={{ href: "/jobs", text: "সব চাকরি দেখুন" }}>
        চাকরির ক্যাটাগরি
      </SectionHeading>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-5 lg:gap-4">
        {categories.map(([href, Icon, title, count, tone = "text-brand"], i) => (
          <Reveal as="li" order={i} key={href} className="max-md:first:col-span-2">
            <Link href={href} className="flex h-full flex-col items-center rounded-xl border border-line bg-paper px-3 py-5 text-center lift hover:bg-brand-soft lg:py-7">
              <Icon className={`size-9 ${tone}`} strokeWidth={1.75} aria-hidden="true" />
              <span className="mt-2 leading-snug font-semibold">{title}</span>
              <span className="text-[0.95rem] text-muted"><Count value={count} /></span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

export function LatestHeading() {
  return (
    <SectionHeading id="latest" icon={Megaphone} more={{ href: "/jobs", text: "আরও চাকরি দেখুন" }}>
      সর্বশেষ সরকারি চাকরি
    </SectionHeading>
  );
}

const HOW: [LucideIcon, string, string][] = [
  [Search, "চাকরি খুঁজুন", "নাম, যোগ্যতা বা শেষ তারিখ দিয়ে পছন্দের চাকরি বেছে নিন"],
  [BadgeCheck, "যোগ্যতা যাচাই করুন", "শিক্ষা, বয়স ও বাড়তি শর্ত মূল বিজ্ঞপ্তির সঙ্গে মিলিয়ে নিন"],
  [FileText, "আবেদন গাইড অনুসরণ করুন", "কাগজপত্র, ছবির মাপ ও ফির নির্দেশনা ধাপে ধাপে দেখুন"],
  [ThumbsUp, "আবেদন সম্পন্ন করুন", "প্রতিষ্ঠানের ওয়েবসাইটে ফরম ও ফি জমা দিয়ে নিশ্চিত হয়ে নিন"],
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how">
      <SectionHeading id="how" icon={Zap}>
        কীভাবে কাজ করে?
      </SectionHeading>
      <ol className="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        {HOW.map(([Icon, title, text], i) => (
          <Reveal as="li" order={i} key={title} className="relative flex flex-col items-center text-center lg:not-last:after:absolute lg:not-last:after:top-5.5 lg:not-last:after:left-[calc(50%+4.25rem)] lg:not-last:after:w-[calc(100%-7rem)] lg:not-last:after:border-t-2 lg:not-last:after:border-dashed lg:not-last:after:border-brand/40">
            <span className="flex items-center gap-3" aria-hidden="true">
              <span className="flex size-9 items-center justify-center rounded-full bg-brand font-bold text-white">{bnNumber(i + 1)}</span>
              <span className="flex size-11 items-center justify-center rounded-full bg-brand-soft">
                <Icon className="size-6 text-brand" />
              </span>
            </span>
            <h3 className="mt-3 text-lg font-bold">{title}</h3>
            <p className="mt-0.5 max-w-60 text-muted">{text}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

const GUIDE_PARTS = ["প্রয়োজনীয় কাগজপত্র", "ছবি ও স্বাক্ষরের সাইজ", "আবেদনের ধাপসমূহ", "ফি ও SMS নির্দেশনা"];

/** Leads to a real guide (`null`: none is verified yet, `undefined`: still loading). Which job it belongs to is said, because every circular has its own rules. */
export function GuideBanner({ example }: { example?: Pick<PublicJob, "id" | "title" | "titleBn"> | null }) {
  return (
    <section id="guide-preview" aria-labelledby="guide-title" aria-busy={example === undefined} className="grid items-center gap-x-8 gap-y-6 overflow-hidden rounded-xl bg-brand-soft px-5 pt-7 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr] lg:pt-0">
      <Reveal className="flex gap-4 lg:py-8">
        <span className="hidden size-14 shrink-0 items-center justify-center rounded-xl bg-brand text-white sm:flex">
          <FileText className="size-8" aria-hidden="true" />
        </span>
        <div>
          <h2 id="guide-title" className="text-2xl font-bold text-brand-deep sm:text-3xl">
            সহজ আবেদন গাইড
          </h2>
          <p className="mt-1 text-lg">আবেদন থেকে ফি জমা পর্যন্ত সবকিছু, ধাপে ধাপে বুঝে নিন।</p>
          {example === undefined ? (
            <>
              <Skeleton className="mt-4 h-12 w-36 rounded-lg" />
              <Skeleton className="mt-3 h-5 w-56 max-w-full" />
            </>
          ) : (
            <Link href={example ? `/jobs/${example.id}#guide` : "/jobs"} className="btn-primary mt-4">
              {example ? "গাইড দেখুন" : "চাকরি বেছে নিন"} <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          )}
          {example && <p className="mt-2 text-[0.95rem] text-muted">উদাহরণ: {example.titleBn ?? example.title} পদের গাইড</p>}
        </div>
      </Reveal>
      <ul className="space-y-3 max-md:pb-7 md:pb-7 lg:py-8">
        {GUIDE_PARTS.map((part, i) => (
          <Reveal as="li" order={i + 1} key={part} className="flex items-center gap-3 text-lg font-medium">
            <CircleCheck className="size-6 shrink-0 fill-brand text-brand-soft" aria-hidden="true" /> {part}
          </Reveal>
        ))}
      </ul>
      <GuideArt className="hidden w-full max-w-80 self-end justify-self-center lg:block" />
    </section>
  );
}

const REASONS: [LucideIcon, string, string][] = [
  [ShieldCheck, "যাচাই করা চাকরি", "যোগ্যতা মূল বিজ্ঞপ্তির সঙ্গে মেলানো"],
  [FileText, "মূল বিজ্ঞপ্তি", "সরাসরি PDF লিংক"],
  [BookOpen, "বাংলা আবেদন গাইড", "সহজ ভাষায় নির্দেশনা"],
  [RefreshCw, "নিয়মিত আপডেট", "নতুন চাকরি স্বয়ংক্রিয়ভাবে যুক্ত"],
];

export function WhyUs({ stats }: { stats?: JobStats }) {
  const last = stats?.lastCollectedAt ? new Date(stats.lastCollectedAt) : null;
  return (
    <section id="verification" aria-labelledby="why" aria-busy={!stats}>
      <SectionHeading id="why" icon={ShieldCheck}>
        কেন {SITE_NAME}?
      </SectionHeading>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {REASONS.map(([Icon, title, text], i) => (
          <Reveal as="li" order={i} key={title} className="flex items-center gap-4 rounded-xl border border-line bg-card p-4">
            <Icon className="size-9 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h3 className="leading-snug font-bold">{title}</h3>
              <p className="text-[0.95rem] text-muted">{text}</p>
            </div>
          </Reveal>
        ))}
      </ul>
      {!stats && <Skeleton className="mt-4 h-5 w-full max-w-3xl" />}
      <p className="mt-3 text-[0.95rem] text-muted">
        {last && <>সর্বশেষ আপডেট: {bnDate(last)}, {bnTime(last)}। </>}
        {stats && stats.underReview > 0 && (
          <>
            আরও {bnNumber(stats.underReview)}টি চলমান পদের যোগ্যতা নিশ্চিত করা যায়নি, তাই এখানে নেই। সেগুলো দেখুন{" "}
            <ExternalLink href={SOURCE_URL} className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-4">
              {SOURCE_NAME}
            </ExternalLink>{" "}
            সাইটে।
          </>
        )}
      </p>
    </section>
  );
}

const QUESTIONS_SHOWN = 3;

export function Faq() {
  return (
    <section aria-labelledby="faq">
      <SectionHeading id="faq" icon={CircleQuestionMark} more={{ href: "/faq", text: "সব প্রশ্ন দেখুন" }}>
        সাধারণ প্রশ্ন
      </SectionHeading>
      <FaqList limit={QUESTIONS_SHOWN} />
    </section>
  );
}

export function Closing() {
  return (
    <section aria-labelledby="closing" className="on-dark relative flex h-full min-h-64 items-center overflow-hidden rounded-xl bg-brand-deep text-white">
      <Image src={memorialPicture} alt="" fill sizes="(min-width: 1024px) 60rem, 200vw" className="object-cover object-right" />
      <div className="absolute inset-0 bg-linear-to-r from-brand-deep/95 via-brand-deep/85 via-75% to-brand-deep/40" />
      <div className="relative flex gap-4 p-6 sm:p-8">
        <Send className="mt-1 hidden size-9 shrink-0 sm:block" aria-hidden="true" />
        <div>
          <h2 id="closing" className="text-2xl font-bold sm:text-3xl">
            আপনার যোগ্যতার চাকরিটি আজই খুঁজে নিন।
          </h2>
          <p className="mt-2 text-lg">{SITE_NAME} আছে, তাই আপনি পারবেন!</p>
          <Link href="/jobs" className={`${cta} mt-5 w-full sm:w-auto`}>
            চাকরি খুঁজুন <ArrowRight className="size-5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
