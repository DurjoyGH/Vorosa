import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { JobsFrame } from "@/app/jobs/(list)/frame";
import { JobFilters, LocationFilter } from "@/components/job-filters";
import { JobList, JobListSkeleton } from "@/components/job-row";
import { Message } from "@/components/message";
import { loadJobs, loadLocations } from "@/lib/data";
import { bnNumber } from "@/lib/format";
import { parseJobQuery, type JobQuery } from "@/lib/jobs/query-params";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = parseJobQuery(await searchParams);
  return {
    title: q ? `“${q}” সরকারি চাকরি` : "সব সরকারি চাকরি",
    description: "এইচএসসি, এসএসসি ও জেএসসি যোগ্যতায় আবেদন করা যায় এমন চলমান সরকারি চাকরির তালিকা।",
    alternates: { canonical: "/jobs" },
    ...(q ? { robots: { index: false, follow: true } } : {}),
  };
}

function pageHref(query: JobQuery, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, page })) {
    if (value !== undefined && value !== "" && key !== "limit") params.set(key, String(value));
  }
  return `/jobs?${params}`;
}

async function Results({ query }: { query: JobQuery }) {
  const { jobs, total, page, totalPages } = await loadJobs(query);
  if (jobs.length === 0) {
    const filtered = query.q || query.deadline || query.published || query.education || query.location || page > 1;
    return (
      <Message
        title={filtered ? "মিল আছে এমন চাকরি পাওয়া যায়নি" : "এই মুহূর্তে যাচাই করা কোনো চাকরি নেই"}
        actions={
          <Link href={filtered ? "/jobs" : "/"} className="btn-primary">
            {filtered ? "সব চাকরি দেখুন" : "প্রথম পাতায় যান"}
          </Link>
        }
      >
        {filtered ? "নামের একটি অংশ লিখে খুঁজুন, যেমন “অফিস”, অথবা ফিল্টার কমিয়ে দেখুন।" : "প্রতি ৬ ঘণ্টায় নতুন বিজ্ঞপ্তি সংগ্রহ করা হয়। পরে আবার দেখুন।"}
      </Message>
    );
  }
  return (
    <>
      <p className="mb-3 text-muted" role="status">
        {bnNumber(total)}টি চাকরি পাওয়া গেছে
      </p>
      <JobList jobs={jobs} now={new Date()} headingLevel="h2" />
      {totalPages > 1 && (
        <nav aria-label="পাতা" className="mt-6 flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={pageHref(query, page - 1)} className="btn-quiet">
              <ArrowLeft className="size-5" aria-hidden="true" /> আগের পাতা
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            পাতা {bnNumber(page)} / {bnNumber(totalPages)}
          </span>
          {page < totalPages ? (
            <Link href={pageHref(query, page + 1)} className="btn-quiet">
              পরের পাতা <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}

async function Locations() {
  return <LocationFilter locations={await loadLocations()} />;
}

export default async function JobsPage({ searchParams }: Props) {
  const query = parseJobQuery(await searchParams);
  return (
    <JobsFrame
      filters={
        <JobFilters>
          {/* No skeleton: this filter exists only when some job names a place. */}
          <Suspense fallback={null}>
            <Locations />
          </Suspense>
        </JobFilters>
      }
    >
      <Suspense key={JSON.stringify(query)} fallback={<JobListSkeleton />}>
        <Results query={query} />
      </Suspense>
    </JobsFrame>
  );
}
