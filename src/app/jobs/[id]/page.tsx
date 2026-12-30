import { ArrowLeft, FileText, ListChecks, ScanText, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ExternalLink } from "@/components/external-link";
import { ApplicationGuide } from "@/components/guide/application-guide";
import { ScanBadge, StateBadge, stateOf } from "@/components/job-row";
import { loadJob } from "@/lib/data";
import { bnDate, bnDigits, bnNumber, bnTime, deadlineLabel, EDUCATION_LABEL, REQUIREMENT_LABEL } from "@/lib/format";
import { SOURCE_NAME, SOURCE_URL } from "@/lib/site";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await loadJob((await params).id);
  if (!job) return { title: "চাকরিটি পাওয়া যায়নি" };
  const title = job.titleBn ?? job.title;
  const organization = job.organizationBn ?? job.organization;
  const description = [
    `${organization}-এ ${title} পদে নিয়োগ।`,
    job.minimumEducation && `যোগ্যতা: ${EDUCATION_LABEL[job.minimumEducation]}।`,
    job.deadline && `আবেদনের শেষ তারিখ: ${bnDate(new Date(job.deadline))}।`,
  ].filter(Boolean).join(" ");
  return {
    title: `${title}, ${organization}`,
    description,
    alternates: { canonical: `/jobs/${job.id}` },
    openGraph: { title, description, url: `/jobs/${job.id}` },
    ...(job.status === "active" ? {} : { robots: { index: false } }),
  };
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-3.5 sm:grid-cols-[13rem_1fr] sm:gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function ageText(min: number | null, max: number | null): string | null {
  if (min && max) return `${bnNumber(min)} থেকে ${bnNumber(max)} বছর`;
  if (max) return `সর্বোচ্চ ${bnNumber(max)} বছর`;
  if (min) return `কমপক্ষে ${bnNumber(min)} বছর`;
  return null;
}

export default async function JobPage({ params }: Props) {
  const job = await loadJob((await params).id);
  if (!job) notFound();

  const now = new Date();
  const deadline = job.deadline ? new Date(job.deadline) : null;
  const published = job.publishedAt ? new Date(job.publishedAt) : null;
  const state = stateOf(job, now);
  const age = ageText(job.ageMin, job.ageMax);

  return (
    <article className="shell pt-6">
      <Link href="/jobs" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-brand hover:underline">
        <ArrowLeft className="size-5" aria-hidden="true" /> সব চাকরি
      </Link>

      <div className="mt-2 grid items-start gap-8 lg:grid-cols-[1fr_20rem] 2xl:grid-cols-[1fr_24rem]">
        <div className="min-w-0">
          <header>
            <div className="flex flex-wrap gap-2">
              <StateBadge job={job} now={now} />
              {job.scanDerived && <ScanBadge />}
            </div>
            <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{job.titleBn ?? job.title}</h1>
            {job.titleBn && (
              <p lang="en" className="mt-1 text-lg text-muted">
                {job.title}
              </p>
            )}
            <p className="mt-3 text-lg font-medium" lang={job.organizationBn ? undefined : "en"}>
              {job.organizationBn ?? job.organization}
            </p>
            {job.organizationBn && (
              <p lang="en" className="text-muted">
                {job.organization}
              </p>
            )}
          </header>

          <section aria-labelledby="facts" className="mt-7 rounded-xl border border-line bg-card px-5 py-4">
            <h2 id="facts" className="text-xl font-bold">
              পদের বিবরণ
            </h2>
            <dl className="mt-1 divide-y divide-line">
              {job.minimumEducation && <Row label="শিক্ষাগত যোগ্যতা">{EDUCATION_LABEL[job.minimumEducation]}</Row>}
              {job.vacancy !== null && <Row label="পদের সংখ্যা">{bnNumber(job.vacancy)}টি</Row>}
              {age && <Row label="বয়সসীমা">{age}</Row>}
              {job.salaryMin !== null && job.salaryMax !== null && (
                <Row label="বেতন স্কেল">
                  {bnNumber(job.salaryMin)} – {bnNumber(job.salaryMax)} টাকা{job.grade !== null && ` (গ্রেড-${bnDigits(job.grade)})`}
                </Row>
              )}
              {job.location && <Row label="স্থান">{job.location}</Row>}
              {published && <Row label="প্রকাশ / আবেদন শুরু">{bnDate(published)}</Row>}
              <Row label="আবেদনের শেষ সময়">{deadline ? `${bnDate(deadline)}, ${bnTime(deadline)}` : "উৎসে উল্লেখ নেই"}</Row>
              {job.advertisementNo && <Row label="বিজ্ঞপ্তি নম্বর">{job.advertisementNo}</Row>}
              {job.circularSerial !== null && <Row label="বিজ্ঞপ্তিতে ক্রমিক">{bnNumber(job.circularSerial)} নম্বর পদ</Row>}
            </dl>
          </section>

          {job.additionalRequirements.length > 0 && (
            <section aria-labelledby="extra" className="mt-6 rounded-xl border border-line bg-card px-5 py-4">
              <h2 id="extra" className="text-xl font-bold">
                বিজ্ঞপ্তিতে আরও যা চাওয়া হয়েছে
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 marker:text-brand">
                {job.additionalRequirements.map((r) => (
                  <li key={r}>{REQUIREMENT_LABEL[r]}</li>
                ))}
              </ul>
            </section>
          )}

          {job.scanDerived && (
            <aside aria-labelledby="scan" className="mt-6 flex gap-3 rounded-xl border border-line bg-card px-5 py-4">
              <ScanText className="mt-1 size-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 id="scan" className="font-bold">
                  স্ক্যান করা বিজ্ঞপ্তি থেকে পড়া <span lang="en">(Scan-derived)</span>
                </h2>
                <p className="mt-1">
                  এই পদের যোগ্যতা ছবি থেকে লেখা শনাক্ত করে (OCR) নেওয়া।
                  {job.ocrConfidence !== null && ` লেখা শনাক্তের নির্ভরযোগ্যতা ${bnNumber(job.ocrConfidence)}%।`} মূল বিজ্ঞপ্তির সঙ্গে মিলিয়ে নিন।
                </p>
                {job.circularUrl && (
                  <ExternalLink href={job.circularUrl} className="mt-1 inline-flex min-h-11 items-center gap-1 font-medium text-brand underline underline-offset-4">
                    মূল বিজ্ঞপ্তি দেখুন (PDF)
                  </ExternalLink>
                )}
              </div>
            </aside>
          )}

          <aside className="mt-6 flex gap-3 rounded-xl bg-amber-soft px-5 py-4 text-amber">
            <TriangleAlert className="mt-1 size-5 shrink-0" aria-hidden="true" />
            <p>
              <strong>আবেদনের আগে মূল বিজ্ঞপ্তি পড়ুন।</strong> যোগ্যতা স্বয়ংক্রিয়ভাবে বিজ্ঞপ্তি থেকে নেওয়া। জেলা, কোটা, বিভাগ বা অভিজ্ঞতার বাড়তি শর্ত থাকতে পারে।
            </p>
          </aside>

          <ApplicationGuide job={job} now={now} />
        </div>

        <aside aria-label="আবেদন" className="space-y-3 rounded-xl border border-line bg-card p-5 lg:sticky lg:top-6">
          <div>
            <p className={`text-2xl font-bold ${state === "closing_soon" ? "text-alert" : ""}`}>{job.status === "active" ? deadlineLabel(deadline, now) : "আবেদন শেষ"}</p>
            {state === "upcoming" && published && <p className="text-muted">আবেদন শুরু {bnDate(published)}, {bnTime(published)}</p>}
          </div>
          {job.applicationUrl && state !== "closed" && (
            <ExternalLink href={job.applicationUrl} className="btn-primary w-full text-lg">
              আবেদন করুন
            </ExternalLink>
          )}
          <a href="#guide" className="btn-quiet w-full">
            <ListChecks className="size-5" aria-hidden="true" /> আবেদনের নিয়ম দেখুন
          </a>
          {job.circularUrl && (
            <ExternalLink href={job.circularUrl} className="btn-quiet w-full">
              <FileText className="size-5" aria-hidden="true" /> মূল বিজ্ঞপ্তি (PDF)
            </ExternalLink>
          )}
          <p className="border-t border-line pt-3 text-[0.95rem] text-muted">
            উৎস:{" "}
            <ExternalLink href={job.sourceUrl ?? SOURCE_URL} className="inline-flex items-center gap-1 font-medium text-brand underline underline-offset-4">
              {SOURCE_NAME}
            </ExternalLink>
            <br />
            সর্বশেষ হালনাগাদ: {bnDate(new Date(job.updatedAt))}
          </p>
        </aside>
      </div>
    </article>
  );
}
