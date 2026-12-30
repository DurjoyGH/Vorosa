import { ScanText } from "lucide-react";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { LoadingNote, Skeleton } from "@/components/skeleton";
import { applicationState, type ApplicationState } from "@/lib/dates";
import { bnDate, bnNumber, deadlineLabel, EDUCATION_LABEL } from "@/lib/format";
import type { PublicJob } from "@/lib/jobs/queries";

const STATE: Record<ApplicationState, { label: string; tone: string }> = {
  upcoming: { label: "আবেদন শুরু হয়নি", tone: "bg-amber-soft text-amber" },
  open: { label: "আবেদন চলছে", tone: "bg-brand-soft text-brand-deep" },
  closing_soon: { label: "শেষ হচ্ছে শিগগির", tone: "bg-alert-soft text-alert" },
  closed: { label: "আবেদন শেষ", tone: "bg-line text-ink" },
};

export function StateBadge({ job, now }: { job: PublicJob; now: Date }) {
  const { label, tone } = STATE[stateOf(job, now)];
  return <span className={`inline-block rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${tone}`}>{label}</span>;
}

/** Marks posts whose requirement was read from a scanned circular by OCR. */
export function ScanBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-card px-2 py-0.5 text-sm font-semibold whitespace-nowrap text-ink">
      <ScanText className="size-4 text-brand" aria-hidden="true" />
      <span lang="en">Scan-derived</span>
    </span>
  );
}

const date = (iso: string | null) => (iso ? new Date(iso) : null);
export const stateOf = (job: PublicJob, now: Date) => (job.status === "active" ? applicationState(date(job.publishedAt), date(job.deadline), now) : "closed");

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted">{label}:</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** One job of the jobs list, laid out like a circular: the post on the left, its deadline on the right. */
export function JobRow({ job, now, headingLevel: Heading = "h3" }: { job: PublicJob; now: Date; headingLevel?: "h2" | "h3" }) {
  const deadline = date(job.deadline);
  const published = date(job.publishedAt);
  const urgent = stateOf(job, now) === "closing_soon";
  return (
    <Reveal as="li" className="group relative grid gap-3 rounded-xl border border-line bg-card p-4 lift sm:grid-cols-[1fr_11rem] sm:gap-6 sm:p-5">
      <div className="min-w-0">
        <Heading className="text-xl font-semibold">
          <Link href={`/jobs/${job.id}`} className="group-hover:text-brand after:absolute after:inset-0">
            {job.titleBn ?? job.title}
          </Link>
        </Heading>
        {job.titleBn && (
          <p lang="en" className="text-[0.95rem] text-muted">
            {job.title}
          </p>
        )}
        <p className="mt-1" lang={job.organizationBn ? undefined : "en"}>
          {job.organizationBn ?? job.organization}
        </p>
        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[0.95rem]">
          {job.minimumEducation && <Fact label="শিক্ষা" value={EDUCATION_LABEL[job.minimumEducation]} />}
          {job.vacancy !== null && <Fact label="পদ" value={`${bnNumber(job.vacancy)}টি`} />}
          {job.location && <Fact label="স্থান" value={job.location} />}
          {published && <Fact label="প্রকাশ" value={bnDate(published)} />}
        </dl>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line pt-3 sm:flex-col sm:items-end sm:justify-start sm:border-0 sm:pt-0 sm:text-right">
        <div>
          <p className={`text-lg font-bold ${urgent ? "text-alert" : ""}`}>{deadlineLabel(deadline, now)}</p>
          {deadline && <p className="text-[0.95rem] text-muted">{bnDate(deadline)}</p>}
        </div>
        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end">
          <StateBadge job={job} now={now} />
          {job.scanDerived && <ScanBadge />}
        </div>
      </div>
    </Reveal>
  );
}

const list = "grid gap-3 min-[106rem]:grid-cols-2";

export function JobList({ jobs, now, headingLevel }: { jobs: PublicJob[]; now: Date; headingLevel?: "h2" | "h3" }) {
  return (
    <ul className={list}>
      {jobs.map((job) => (
        <JobRow key={job.id} job={job} now={now} headingLevel={headingLevel} />
      ))}
    </ul>
  );
}

export function JobListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      <LoadingNote>চাকরির তালিকা লোড হচ্ছে</LoadingNote>
      <div aria-hidden="true">
        <Skeleton className="mb-3.5 h-5 w-40" />
        <div className={list}>
          {Array.from({ length: rows }, (_, i) => (
            <div key={i} className="grid h-48 content-start gap-4 rounded-xl border border-line bg-card p-4 sm:h-38 sm:grid-cols-[1fr_11rem] sm:gap-6 sm:p-5">
              <div>
                <Skeleton className="mt-1 h-5 w-1/2" />
                <Skeleton className="mt-2.5 h-4 w-1/3" />
                <Skeleton className="mt-3 h-4 w-2/5" />
                <Skeleton className="mt-3 h-4 w-4/5" />
              </div>
              <div className="flex justify-between gap-2 sm:flex-col sm:items-end sm:justify-start">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-6 w-28" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
