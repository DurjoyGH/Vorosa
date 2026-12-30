import { ArrowRight, Search } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ExternalLink } from "@/components/external-link";
import { JobList, JobListSkeleton } from "@/components/job-row";
import { Message } from "@/components/message";
import { loadJobs, loadStats } from "@/lib/data";
import { bnDate, bnNumber, bnTime, deadlineLabel } from "@/lib/format";
import { parseJobQuery } from "@/lib/jobs/query-params";
import { SOURCE_NAME, SOURCE_URL, TAGLINE } from "@/lib/site";

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end border-l-2 border-accent pl-3">
      <dt className="text-white/85">{label}</dt>
      <dd className="text-3xl leading-tight font-bold">{value}</dd>
    </div>
  );
}

async function Stats() {
  const stats = await loadStats();
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4 lg:grid-cols-2">
      <Figure value={bnNumber(stats.openEligible)} label="আবেদন চলছে" />
      <Figure value={bnNumber(stats.openVacancies)} label="মোট শূন্য পদ" />
      <Figure value={bnNumber(stats.recentlyAdded)} label="গত ৭ দিনে যুক্ত" />
      <Figure value={bnNumber(stats.totalEligible)} label="এ পর্যন্ত যাচাই করা" />
    </dl>
  );
}

async function LatestJobs() {
  const { jobs, total } = await loadJobs(parseJobQuery({ limit: "8" }));
  if (jobs.length === 0) {
    return (
      <Message
        as="h3"
        title="এই মুহূর্তে যাচাই করা কোনো চাকরি নেই"
        actions={<ExternalLink href={SOURCE_URL} className="btn-quiet">{SOURCE_NAME}</ExternalLink>}
      >
        প্রতি ৬ ঘণ্টায় নতুন বিজ্ঞপ্তি সংগ্রহ করা হয়। ততক্ষণে মূল উৎসে সব সরকারি বিজ্ঞপ্তি দেখতে পারেন।
      </Message>
    );
  }
  return (
    <>
      <JobList jobs={jobs} now={new Date()} />
      {total > jobs.length && (
        <Link href="/jobs" className="btn-primary mt-5 w-full sm:w-auto">
          সব {bnNumber(total)}টি চাকরি দেখুন <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      )}
    </>
  );
}

async function ClosingSoon() {
  const { jobs } = await loadJobs(parseJobQuery({ sort: "deadline", limit: "5" }));
  if (jobs.length === 0) return null;
  const now = new Date();
  return (
    <section aria-labelledby="closing">
      <h2 id="closing" className="text-xl font-bold">
        আগে যেগুলোর সময় শেষ
      </h2>
      <ol className="mt-3 divide-y divide-line border-y border-line">
        {jobs.map((job) => (
          <li key={job.id}>
            <Link href={`/jobs/${job.id}`} className="flex min-h-12 items-baseline justify-between gap-3 py-3 hover:text-brand">
              <span className="min-w-0 font-medium">{job.titleBn ?? job.title}</span>
              <span className="shrink-0 text-[0.95rem] text-muted">{deadlineLabel(job.deadline ? new Date(job.deadline) : null, now)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

async function Verification() {
  const stats = await loadStats();
  const last = stats.lastCollectedAt ? new Date(stats.lastCollectedAt) : null;
  return (
    <section id="verification" aria-labelledby="verification-title" className="text-[0.98rem]">
      <h2 id="verification-title" className="text-xl font-bold">
        যেভাবে যাচাই হয়
      </h2>
      <p className="mt-2 text-muted">
        প্রতিটি পদের শিক্ষাগত যোগ্যতা মূল বিজ্ঞপ্তির ছক থেকে পড়া হয়। এইচএসসি বা তার কম যোগ্যতা স্পষ্টভাবে পাওয়া গেলেই পদটি এখানে দেখানো হয়। স্ক্যান করা বিজ্ঞপ্তি থেকে পড়া পদে{" "}
        <span lang="en" className="font-semibold text-ink">
          Scan-derived
        </span>{" "}
        লেখা থাকে।
      </p>
      {stats.underReview > 0 && (
        <p className="mt-3 text-muted">
          আরও <strong className="font-semibold text-ink">{bnNumber(stats.underReview)}টি চলমান পদের</strong> যোগ্যতা স্বয়ংক্রিয়ভাবে নিশ্চিত করা যায়নি, কারণ বিজ্ঞপ্তির
          স্ক্যান বা ছক স্পষ্টভাবে পড়া যায়নি। সেগুলো{" "}
          <ExternalLink href={SOURCE_URL} className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-4">
            {SOURCE_NAME}
          </ExternalLink>
          -এ দেখুন।
        </p>
      )}
      {last && (
        <p className="mt-3 text-muted">
          সর্বশেষ সংগ্রহ: {bnDate(last)}, {bnTime(last)}
        </p>
      )}
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="on-dark bg-brand-deep text-white">
        <div className="shell grid items-end gap-10 py-10 sm:py-14 lg:grid-cols-[1.6fr_1fr]">
          <div>
            <h1 className="text-4xl font-bold sm:text-5xl">{TAGLINE}</h1>
            <p className="mt-3 max-w-xl text-lg text-white/90">এইচএসসি, এসএসসি বা জেএসসি পাশে আবেদন করা যায়, এমন সরকারি চাকরি এক জায়গায়।</p>
            <Form action="/jobs" role="search" className="mt-7 flex max-w-xl flex-col gap-2 sm:flex-row">
              <label htmlFor="hero-search" className="sr-only">
                পদ বা প্রতিষ্ঠানের নাম
              </label>
              <input id="hero-search" type="search" name="q" maxLength={100} placeholder="পদ বা প্রতিষ্ঠানের নাম লিখুন" className="field border-white" />
              <button type="submit" className="btn shrink-0 bg-accent text-ink hover:bg-accent-soft">
                <Search className="size-5" aria-hidden="true" /> চাকরি খুঁজুন
              </button>
            </Form>
          </div>
          <Suspense fallback={<div className="h-36" aria-hidden="true" />}>
            <Stats />
          </Suspense>
        </div>
      </section>

      <div className="shell mt-10 grid gap-10 lg:grid-cols-[1fr_19rem]">
        <section aria-labelledby="latest" className="min-w-0">
          <h2 id="latest" className="mb-4 text-2xl font-bold">
            সম্প্রতি প্রকাশিত চাকরি
          </h2>
          <Suspense fallback={<JobListSkeleton />}>
            <LatestJobs />
          </Suspense>
        </section>
        <aside className="space-y-10">
          <Suspense fallback={<div className="h-64" aria-hidden="true" />}>
            <ClosingSoon />
          </Suspense>
          <Suspense fallback={<div className="h-64" aria-hidden="true" />}>
            <Verification />
          </Suspense>
        </aside>
      </div>
    </>
  );
}
