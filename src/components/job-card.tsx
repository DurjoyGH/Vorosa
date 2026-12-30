import { ArrowRight, CalendarDays, GraduationCap, Landmark, Users } from "lucide-react";
import Link from "next/link";
import { ScanBadge, StateBadge, stateOf } from "@/components/job-row";
import { Reveal } from "@/components/motion/reveal";
import { LoadingNote, Skeleton } from "@/components/skeleton";
import { bnDate, bnNumber, deadlineLabel, EDUCATION_LABEL } from "@/lib/format";
import type { PublicJob } from "@/lib/jobs/queries";

/** A job as a card, for short selections; long lists use `JobRow`. The whole card leads to the details. */
export function JobCard({ job, now, order }: { job: PublicJob; now: Date; order?: number }) {
  const deadline = job.deadline ? new Date(job.deadline) : null;
  const urgent = stateOf(job, now) === "closing_soon";
  const title = job.titleBn ?? job.title;
  return (
    <Reveal as="li" order={order} className="group relative flex gap-4 rounded-xl border border-line bg-card p-4 lift sm:p-5">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-brand bg-brand-soft text-brand" aria-hidden="true">
        <Landmark className="size-7" strokeWidth={1.75} />
      </span>
      <div className="flex min-w-0 grow flex-col">
        <h3 className="text-lg font-bold group-hover:text-brand">{title}</h3>
        <p className="leading-snug text-muted" lang={job.organizationBn ? undefined : "en"}>
          {job.organizationBn ?? job.organization}
        </p>
        <ul className="mt-2 mb-4 space-y-1 text-[0.95rem]">
          <li className="flex flex-wrap gap-x-4">
            {job.minimumEducation && (
              <span className="flex items-center gap-1.5">
                <GraduationCap className="size-4.5 shrink-0 text-brand" aria-hidden="true" /> {EDUCATION_LABEL[job.minimumEducation]}
              </span>
            )}
            {job.vacancy !== null && (
              <span className="flex items-center gap-1.5">
                <Users className="size-4.5 shrink-0 text-brand" aria-hidden="true" /> {bnNumber(job.vacancy)}টি পদ
              </span>
            )}
          </li>
          <li className="flex gap-1.5">
            <CalendarDays className="mt-0.5 size-4.5 shrink-0 text-brand" aria-hidden="true" />
            <span>
              শেষ তারিখ: {deadline && <strong className="font-semibold whitespace-nowrap">{bnDate(deadline)},</strong>}{" "}
              <strong className={`font-semibold whitespace-nowrap ${urgent ? "text-alert" : ""}`}>{deadlineLabel(deadline, now)}</strong>
            </span>
          </li>
          <li className="flex flex-wrap gap-2 pt-1">
            <StateBadge job={job} now={now} />
            {job.scanDerived && <ScanBadge />}
          </li>
        </ul>
        <Link href={`/jobs/${job.id}`} className="mt-auto inline-flex min-h-11 items-center gap-2 self-start rounded-full border border-brand px-5 font-semibold text-brand transition-colors after:absolute after:inset-0 group-hover:bg-brand group-hover:text-white">
          বিস্তারিত দেখুন<span className="sr-only">: {title}</span>
          <ArrowRight className="size-5" aria-hidden="true" />
        </Link>
      </div>
    </Reveal>
  );
}

const grid = "grid gap-4 md:grid-cols-2 lg:grid-cols-3";

export function JobCardGrid({ jobs, now }: { jobs: PublicJob[]; now: Date }) {
  return (
    <ul className={grid}>
      {jobs.map((job, i) => (
        <JobCard key={job.id} job={job} now={now} order={i % 3} />
      ))}
    </ul>
  );
}

export function JobCardSkeleton({ cards }: { cards: number }) {
  return (
    <>
      <LoadingNote>চাকরির তালিকা লোড হচ্ছে</LoadingNote>
      <div className={grid} aria-hidden="true">
        {Array.from({ length: cards }, (_, i) => (
          <div key={i} className="flex h-66 gap-4 rounded-xl border border-line bg-card p-4 sm:p-5">
            <Skeleton className="size-14 shrink-0 rounded-full" />
            <div className="flex grow flex-col">
              <Skeleton className="mt-1 h-5 w-3/4" />
              <Skeleton className="mt-2.5 h-4 w-1/2" />
              <Skeleton className="mt-5 h-4 w-2/3" />
              <Skeleton className="mt-2.5 h-4 w-11/12" />
              <Skeleton className="mt-4 h-6 w-28" />
              <Skeleton className="mt-auto h-11 w-40 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
