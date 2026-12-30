import { AlarmClock, BadgeCheck, ChevronDown, CircleAlert, FileText, Globe, MessageSquareText, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { ExternalLink } from "@/components/external-link";
import { ScanBadge } from "@/components/job-row";
import type { JobGuide } from "@/lib/application-guide/for-job";
import { DISCLAIMER, DOCUMENTS, GUIDE_STATE, NOTES, SECTION, STAGES, STEPS } from "@/lib/application-guide/labels";
import type { Fact, FeeTier, GuideState, ImageSize, ListedItem, StepKind } from "@/lib/application-guide/types";
import { bnDate, bnDigits, bnNumber, bnTime, deadlineLabel } from "@/lib/format";
import type { PublicJobWithGuide } from "@/lib/jobs/queries";
import { SOURCE_NAME, SOURCE_URL } from "@/lib/site";
import { Fold, PageLink, Unconfirmed } from "./parts";
import { CheckItem, Progress } from "./progress";

const STATE_LOOK: Record<GuideState, { icon: typeof BadgeCheck; tone: string }> = {
  verified: { icon: BadgeCheck, tone: "bg-brand-soft text-brand-deep" },
  partially_verified: { icon: CircleAlert, tone: "bg-amber-soft text-amber" },
  needs_review: { icon: ShieldAlert, tone: "bg-alert-soft text-alert" },
};

function GuideStateBadge({ state }: { state: GuideState }) {
  const { icon: Icon, tone } = STATE_LOOK[state];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${tone}`}>
      <Icon className="size-4" aria-hidden="true" /> {GUIDE_STATE[state].label}
    </span>
  );
}

const taka = (n: number) => `${bnNumber(n)} টাকা`;

function tierName({ scope, ranges }: FeeTier): string {
  if (scope === "all") return "সব পদ";
  const list = ranges.map(([a, b]) => (a === b ? bnNumber(a) : `${bnNumber(a)} থেকে ${bnNumber(b)}`)).join(", ");
  return scope === "grade" ? `গ্রেড ${list}` : `বিজ্ঞপ্তির ক্রমিক ${list}`;
}

/** The upload requirements of one image, with its frame drawn in the right proportions. */
function ImageCard({ title, size, maxKb, format, circular }: { title: string; size: Fact<ImageSize> | null; maxKb: Fact<number> | null; format: Fact<string> | null; circular: string | null }) {
  const page = size?.page ?? maxKb?.page;
  return (
    <div className="flex flex-col rounded-xl border border-line p-4">
      <h4 className="text-lg font-bold">{title}</h4>
      <div className="my-3 flex h-28 items-center justify-center rounded-lg bg-paper" aria-hidden="true">
        {size?.value ? (
          <div className="flex items-center justify-center rounded border-2 border-dashed border-brand bg-card text-sm font-semibold text-brand" style={{ aspectRatio: `${size.value.width} / ${size.value.height}`, width: size.value.width > size.value.height * 1.5 ? "85%" : undefined, height: size.value.width > size.value.height * 1.5 ? undefined : "85%" }}>
            {bnDigits(size.value.width)} × {bnDigits(size.value.height)}
          </div>
        ) : (
          <CircleAlert className="size-8 text-amber" />
        )}
      </div>
      <dl className="space-y-1.5">
        {size?.value && (
          <div>
            <dt className="text-muted">মাপ</dt>
            <dd className="font-semibold">দৈর্ঘ্য {bnDigits(size.value.width)} × প্রস্থ {bnDigits(size.value.height)} pixel</dd>
          </div>
        )}
        {maxKb?.value && (
          <div>
            <dt className="text-muted">ফাইলের সর্বোচ্চ সাইজ</dt>
            <dd className="font-semibold">{bnDigits(maxKb.value)} KB</dd>
          </div>
        )}
        <div>
          <dt className="text-muted">ফরম্যাট</dt>
          <dd className="font-semibold">{format?.value ?? "এই বিজ্ঞপ্তি থেকে পাওয়া যায়নি"}</dd>
        </div>
      </dl>
      <div className="mt-3 space-y-2">
        {!size?.value && <Unconfirmed url={circular} page={page}>মাপ মূল বিজ্ঞপ্তিতে দেখুন।</Unconfirmed>}
        {maxKb && !maxKb.value && <Unconfirmed url={circular} page={maxKb.page}>ফাইলের সর্বোচ্চ সাইজ মূল বিজ্ঞপ্তিতে দেখুন।</Unconfirmed>}
        {page && size?.value && <PageLink url={circular} page={page} />}
      </div>
    </div>
  );
}

function FeeCard({ fee }: { fee: FeeTier }) {
  return (
    <dl className="divide-y divide-line rounded-xl border border-line px-4">
      {fee.fee !== null && fee.charge !== null && (
        <>
          <div className="flex justify-between gap-4 py-2.5"><dt>আবেদন ফি</dt><dd className="font-semibold whitespace-nowrap">{taka(fee.fee)}</dd></div>
          <div className="flex justify-between gap-4 py-2.5"><dt>টেলিটকের সার্ভিস চার্জ (ভ্যাটসহ)</dt><dd className="font-semibold whitespace-nowrap">{taka(fee.charge)}</dd></div>
        </>
      )}
      <div className="flex items-baseline justify-between gap-4 py-2.5"><dt className="font-bold">মোট</dt><dd className="text-2xl font-bold whitespace-nowrap text-brand">{taka(fee.total)}</dd></div>
    </dl>
  );
}

/** What to type and where to send it. The capital words stand for the applicant's own numbers. */
function SmsCard({ order, words, to, reply }: { order: string; words: ReactNode; to: string; reply: string }) {
  return (
    <div className="rounded-xl border border-line p-4">
      <h4 className="flex items-center gap-2 font-bold"><MessageSquareText className="size-5 text-brand" aria-hidden="true" /> {order}</h4>
      <p className="mt-2 rounded-lg bg-paper px-3 py-2.5 text-lg font-semibold break-words" lang="en">{words}</p>
      <p className="mt-2">পাঠাবেন <strong lang="en">{to}</strong> নম্বরে</p>
      <p className="text-muted">{reply}</p>
    </div>
  );
}

function Step({ number, item, circular, children }: { number: number; item: ListedItem<StepKind>; circular: string | null; children?: ReactNode }) {
  const { title, body, warning } = STEPS[item.kind];
  return (
    <li className="relative flex gap-4 pb-7 last:pb-0 not-last:before:absolute not-last:before:top-10 not-last:before:bottom-0 not-last:before:left-5 not-last:before:w-0.5 not-last:before:-translate-x-1/2 not-last:before:bg-line">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand text-lg font-bold text-white" aria-hidden="true">{bnNumber(number)}</span>
      <div className="min-w-0 grow pt-1.5">
        <div className="flex items-start justify-between gap-3">
          <h4 className="text-lg font-bold">{title}</h4>
          <span className="-mt-2 shrink-0"><PageLink url={circular} page={item.page} /></span>
        </div>
        <p>{body}</p>
        {children}
        {warning && <p className="mt-1.5 border-l-4 border-accent pl-3 font-semibold">{warning}</p>}
        {item.state === "needs_review" && <p className="text-[0.95rem] font-semibold text-amber">যাচাই করা যায়নি</p>}
      </div>
    </li>
  );
}

function Shell({ badges, children }: { badges: ReactNode; children: ReactNode }) {
  return (
    <section id="guide" aria-labelledby="guide-title" className="mt-8 scroll-mt-4 overflow-hidden rounded-xl border border-line bg-card">
      <header className="on-dark bg-brand-deep px-5 py-6 text-white">
        <h2 id="guide-title" className="text-2xl font-bold sm:text-3xl">সহজ আবেদন গাইড</h2>
        <p className="mt-1 text-lg">আবেদন থেকে ফি জমা পর্যন্ত সবকিছু, ধাপে ধাপে বুঝে নিন।</p>
        <div className="mt-3 flex flex-wrap gap-2">{badges}</div>
      </header>
      {children}
    </section>
  );
}

function Source({ job, guide }: { job: PublicJobWithGuide; guide: JobGuide | null }) {
  return (
    <footer className="space-y-4 border-t border-line bg-paper px-5 py-6">
      <h3 className="text-xl font-bold">তথ্যের উৎস</h3>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="text-muted">কোথা থেকে নেওয়া</dt>
          <dd className="font-medium">
            <ExternalLink href={job.sourceUrl ?? SOURCE_URL} className="inline-flex items-center gap-1 text-brand underline underline-offset-4">{SOURCE_NAME}</ExternalLink>-এ প্রকাশিত নিয়োগ বিজ্ঞপ্তি
          </dd>
        </div>
        <div>
          <dt className="text-muted">যাচাইয়ের অবস্থা</dt>
          <dd className="font-medium">{GUIDE_STATE[guide?.state ?? "needs_review"].label}</dd>
        </div>
        {guide && guide.pages.length > 0 && (
          <div>
            <dt className="text-muted">বিজ্ঞপ্তির যে পৃষ্ঠাগুলো থেকে নেওয়া</dt>
            <dd className="font-medium">{guide.pages.map(bnNumber).join(", ")}</dd>
          </div>
        )}
        {guide && (
          <div>
            <dt className="text-muted">যেভাবে পড়া হয়েছে</dt>
            <dd className="font-medium">{guide.scanDerived ? `স্ক্যান করা ছবি থেকে (OCR)${guide.confidence !== null ? `, নির্ভরযোগ্যতা ${bnNumber(guide.confidence)}%` : ""}` : "বিজ্ঞপ্তির PDF-এর লেখা থেকে"}</dd>
          </div>
        )}
      </dl>
      <div className="flex flex-wrap gap-3">
        {job.circularUrl && <ExternalLink href={job.circularUrl} className="btn-quiet"><FileText className="size-5" aria-hidden="true" /> মূল বিজ্ঞপ্তি (PDF)</ExternalLink>}
        {job.applicationUrl && <ExternalLink href={job.applicationUrl} className="btn-quiet"><Globe className="size-5" aria-hidden="true" /> আবেদনের ওয়েবসাইট</ExternalLink>}
      </div>
      <p className="border-l-4 border-accent pl-4 font-medium">{DISCLAIMER}</p>
    </footer>
  );
}

/** How to apply for one job, from the papers to the fee, as far as its own circular could be read. */
export function ApplicationGuide({ job, now }: { job: PublicJobWithGuide; now: Date }) {
  const { guide, circularUrl: circular } = job;
  if (!guide || guide.state === "needs_review") {
    return (
      <Shell badges={<><GuideStateBadge state="needs_review" />{guide?.scanDerived && <ScanBadge />}</>}>
        <div className="space-y-3 px-5 py-6">
          <p>{guide?.siteConflict ? "বিজ্ঞপ্তিতে লেখা আবেদনের ওয়েবসাইট এই পদের ওয়েবসাইটের সঙ্গে মেলেনি।" : guide ? GUIDE_STATE.needs_review.explanation : "এই বিজ্ঞপ্তির গাইড এখনো তৈরি হয়নি।"} ভুল নির্দেশনা দেওয়ার চেয়ে আমরা মূল বিজ্ঞপ্তিটি দেখাচ্ছি।</p>
          <p className="font-semibold">মূল বিজ্ঞপ্তিতে এগুলো খুঁজে নিন:</p>
          <ul className="list-disc space-y-1 pl-5 marker:text-brand">
            <li>আবেদন শুরু ও শেষের তারিখ</li>
            <li>ছবি ও স্বাক্ষরের মাপ</li>
            <li>আপনার পদের আবেদন ফি এবং তা জমা দেওয়ার নিয়ম</li>
            <li>মৌখিক পরীক্ষায় যেসব কাগজ লাগবে</li>
          </ul>
        </div>
        <Source job={job} guide={guide} />
      </Shell>
    );
  }

  const { sms, fee, reducedFee, payWithinHours } = guide;
  const listed = job.deadline ? new Date(job.deadline) : null;
  const printed = guide.closesAt?.value ? new Date(guide.closesAt.value) : null;
  // When the two differ, the earlier one is the safe one to plan for.
  const deadline = listed && printed && guide.deadlineConflict ? (listed < printed ? listed : printed) : (listed ?? printed);
  const has = (kind: StepKind) => guide.steps.some((s) => s.kind === kind);
  const stages = STAGES.map((stage) => ({ ...stage, items: guide.documents.filter((d) => DOCUMENTS[d.kind].stage === stage.id) })).filter((s) => s.items.length > 0);
  const paper = (kind: string) => `paper:${kind}`;
  const final = [
    ["submitted", "ফরম Submit করেছি"],
    ...(has("applicant_copy") ? [["copy", "Applicant's Copy নামিয়ে সব তথ্য মিলিয়েছি"]] : []),
    ["paid", "ফি জমা দিয়েছি"],
    ...(has("payment_confirmed") ? [["confirmed", "ফি জমার নিশ্চিতকরণ SMS পেয়েছি"]] : []),
    ...(has("keep_credentials") ? [["credentials", "User ID ও Password নিরাপদে রেখেছি"]] : []),
  ].map(([id, label]) => ({ id: `done:${id}`, label: label! }));
  const hours = payWithinHours?.value ? `${bnNumber(payWithinHours.value)} ঘণ্টার মধ্যে` : null;

  return (
    <Shell badges={<><GuideStateBadge state={guide.state} />{guide.scanDerived && <ScanBadge />}</>}>
      <div className="space-y-4 px-5 py-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-alert-soft p-4 text-alert">
            <p className="flex items-center gap-2 font-semibold"><AlarmClock className="size-5" aria-hidden="true" /> আবেদনের শেষ সময়</p>
            <p className="mt-1 text-xl font-bold">{deadline ? `${bnDate(deadline)}, ${bnTime(deadline)}` : "মূল বিজ্ঞপ্তিতে দেখুন"}</p>
            {deadline && <p>{deadlineLabel(deadline, now)}</p>}
            {deadline && !printed && <p>Alljobs-এর তালিকা অনুযায়ী। বিজ্ঞপ্তিতে মিলিয়ে নিন।</p>}
          </div>
          <div className="rounded-xl bg-amber-soft p-4 text-amber">
            <p className="flex items-center gap-2 font-semibold"><AlarmClock className="size-5" aria-hidden="true" /> ফি জমার সময়</p>
            <p className="mt-1 text-xl font-bold">{hours ? `Submit করার ${hours}` : "মূল বিজ্ঞপ্তিতে দেখুন"}</p>
            <p>শুধু ফরম জমা দিলে আবেদন সম্পূর্ণ হয় না।</p>
          </div>
        </div>
        {guide.deadlineConflict && listed && printed && (
          <Unconfirmed url={circular} page={guide.closesAt?.page}>
            বিজ্ঞপ্তিতে শেষ তারিখ {bnDate(printed)}, কিন্তু আবেদনের তালিকায় {bnDate(listed)}। আগেরটি ধরে এগোন এবং বিজ্ঞপ্তি মিলিয়ে নিন।
          </Unconfirmed>
        )}
        <p>{GUIDE_STATE[guide.state].explanation}</p>
        {guide.unverified.length > 0 && (
          <div className="rounded-lg bg-amber-soft px-4 py-3 text-amber">
            <p className="font-bold">যেগুলো নিশ্চিত হওয়া যায়নি:</p>
            <ul className="list-disc pl-5">{guide.unverified.map((s) => <li key={s}>{SECTION[s]}</li>)}</ul>
          </div>
        )}
      </div>

      {stages.length > 0 && (
        <Fold id="guide-papers" title="কী কী লাগবে" note="কোনটি এখন লাগবে আর কোনটি পরে, আলাদা করে দেখুন">
          <Progress jobId={job.id} ids={guide.documents.map((d) => paper(d.kind))} label="প্রস্তুত" />
          <div className="mt-4 space-y-3">
            {stages.map(({ id, title, when, items }) => (
              <details key={id} open={id !== "viva"} className="group/stage">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg bg-paper px-3 py-2 [&::-webkit-details-marker]:hidden">
                  <span>
                    <h4 className="text-lg font-bold">{title} <span className="font-medium text-muted">({bnNumber(items.length)}টি)</span></h4>
                    <span className={id === "viva" ? "font-semibold text-amber" : "text-muted"}>{when}</span>
                  </span>
                  <ChevronDown className="size-5 shrink-0 text-brand transition-transform duration-200 group-open/stage:rotate-180" aria-hidden="true" />
                </summary>
                <ul className="mt-1">
                  {items.map((item) => {
                    const { label, purpose, only } = DOCUMENTS[item.kind];
                    return (
                      <li key={item.kind} className="grid grid-cols-[1fr_auto] gap-2 pr-2">
                        <CheckItem jobId={job.id} id={paper(item.kind)} label={label}>
                          <span className="block text-muted">{purpose}</span>
                          {only && <span className="block text-[0.95rem] font-semibold">শুধু {only}</span>}
                          {item.state === "needs_review" && <span className="block text-[0.95rem] font-semibold text-amber">যাচাই করা যায়নি, বিজ্ঞপ্তিতে মিলিয়ে নিন</span>}
                        </CheckItem>
                        <PageLink url={circular} page={item.page} />
                      </li>
                    );
                  })}
                </ul>
              </details>
            ))}
          </div>
          <p className="mt-4 text-muted">বিজ্ঞপ্তি থেকে যেগুলো শনাক্ত করা গেছে, শুধু সেগুলোই এখানে আছে। এর বাইরেও কাগজ লাগতে পারে।</p>
        </Fold>
      )}

      <Fold id="guide-images" title="ছবি ও স্বাক্ষরের মাপ">
        <div className="grid gap-4 sm:grid-cols-2">
          <ImageCard title="রঙিন ছবি" size={guide.photoSize} maxKb={guide.photoMaxKb} format={guide.imageFormat} circular={circular} />
          <ImageCard title="স্বাক্ষর" size={guide.signatureSize} maxKb={guide.signatureMaxKb} format={guide.imageFormat} circular={circular} />
        </div>
      </Fold>

      <Fold id="guide-steps" title="ধাপে ধাপে আবেদন" note={`মোট ${bnNumber(guide.steps.length)}টি ধাপ`}>
        <ol className="pt-1">
          {guide.steps.map((item, i) => (
            <Step key={item.kind} number={i + 1} item={item} circular={circular}>
              {item.kind === "open_site" && job.applicationUrl && (
                <ExternalLink href={job.applicationUrl} className="inline-flex min-h-11 max-w-full items-center gap-1 font-semibold break-all text-brand underline underline-offset-4">{job.applicationUrl.replace(/^https?:\/\/|\/$/g, "")}</ExternalLink>
              )}
              {item.kind === "applicant_copy" && guide.notes.some((n) => n.kind === "reapply_before_payment") && <p className="mt-1.5 border-l-4 border-accent pl-3 font-semibold">ভুল চোখে পড়লে ফি দেবেন না। আগে নতুন করে আবেদন করুন।</p>}
              {item.kind === "first_sms" && sms?.value && <p className="font-semibold" lang="en">{sms.value.code} User ID → {sms.value.number}</p>}
              {item.kind === "second_sms" && sms?.value && <p className="font-semibold" lang="en">{sms.value.code} Yes PIN → {sms.value.number}</p>}
              {item.kind === "second_sms" && hours && <p>ফরম Submit করার {hours} ফি জমা দিন।</p>}
            </Step>
          ))}
        </ol>
      </Fold>

      <Fold id="guide-payment" title="আবেদন ফি ও জমার নিয়ম">
        <div className="space-y-4">
          {fee?.value ? (
            <>
              <FeeCard fee={fee.value} />
              <PageLink url={circular} page={fee.page} />
            </>
          ) : guide.feeOptions.length > 0 ? (
            <>
              <Unconfirmed url={circular} page={fee?.page}>এই পদের ফি কোনটি, নিশ্চিত হওয়া যায়নি। বিজ্ঞপ্তিতে আপনার পদের ক্রমিক বা গ্রেড দেখে মিলিয়ে নিন।</Unconfirmed>
              <ul className="divide-y divide-line rounded-xl border border-line px-4">
                {guide.feeOptions.map((o) => <li key={tierName(o)} className="flex justify-between gap-4 py-2.5"><span>{tierName(o)}</span><strong>মোট {taka(o.total)}</strong></li>)}
              </ul>
            </>
          ) : (
            <Unconfirmed url={circular} page={fee?.page}>এই পদের আবেদন ফি মূল বিজ্ঞপ্তিতে দেখুন।</Unconfirmed>
          )}
          {reducedFee?.value && reducedFee.value.total !== fee?.value?.total && (
            <p>প্রতিবন্ধী, ক্ষুদ্র নৃ-গোষ্ঠী ও তৃতীয় লিঙ্গের প্রার্থীদের জন্য মোট ফি <strong>{taka(reducedFee.value.total)}</strong>। <PageLink url={circular} page={reducedFee.page} /></p>
          )}
          {sms?.value ? (
            <>
              <p>ফি দিতে হয় টেলিটক প্রি-পেইড নম্বর থেকে দুটি SMS পাঠিয়ে। <strong>User ID</strong> পাবেন Applicant&apos;s Copy-তে, <strong>PIN</strong> পাবেন প্রথম SMS-এর উত্তরে।</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <SmsCard order="প্রথম SMS" words={<>{sms.value.code} <span className="text-muted">[space]</span> User ID</>} to={sms.value.number} reply="উত্তরে ফির পরিমাণ ও PIN আসবে।" />
                <SmsCard order="দ্বিতীয় SMS" words={<>{sms.value.code} <span className="text-muted">[space]</span> Yes <span className="text-muted">[space]</span> PIN</>} to={sms.value.number} reply="উত্তরে ফি জমার নিশ্চিতকরণ আসবে।" />
              </div>
              <PageLink url={circular} page={sms.page} />
            </>
          ) : (
            <Unconfirmed url={circular} page={sms?.page}>ফি জমার নিয়ম ও SMS কোড মূল বিজ্ঞপ্তিতে দেখুন। অন্য প্রতিষ্ঠানের কোড ব্যবহার করবেন না।</Unconfirmed>
          )}
          <div className="rounded-xl bg-brand-soft p-4 text-brand-deep">
            <p className="font-bold">আবেদন কখন সম্পূর্ণ হবে?</p>
            <p>ফরম Submit করে ফি জমা দেওয়ার পর। {has("payment_confirmed") ? "ফি জমার নিশ্চিতকরণ SMS না আসা পর্যন্ত আবেদন সম্পূর্ণ ধরে নেবেন না।" : "ফি জমা হয়েছে কি না, নিশ্চিত হয়ে নিন।"}</p>
          </div>
        </div>
      </Fold>

      {guide.notes.length > 0 && (
        <Fold id="guide-warnings" title="যে ভুলগুলো এড়াবেন">
          <ul className="space-y-3">
            {guide.notes.map((n) => (
              <li key={n.kind} className="flex items-center justify-between gap-3 border-l-4 border-accent pl-4">
                <p className="font-medium">
                  {NOTES[n.kind]}
                  {n.state === "needs_review" && <span className="block text-[0.95rem] font-semibold text-amber">যাচাই করা যায়নি</span>}
                </p>
                <PageLink url={circular} page={n.page} />
              </li>
            ))}
          </ul>
        </Fold>
      )}

      <Fold id="guide-done" title="শেষবার মিলিয়ে নিন" note="সবগুলোতে টিক দিতে পারলে আবেদন সম্পূর্ণ">
        <Progress jobId={job.id} ids={final.map((f) => f.id)} label="সম্পন্ন" />
        <ul className="-mx-2 mt-2">{final.map((f) => <li key={f.id}><CheckItem jobId={job.id} id={f.id} label={f.label} /></li>)}</ul>
        <p className="mt-3 text-muted">টিকচিহ্ন শুধু আপনার এই ব্রাউজারে থাকে। এখানে কোনো কাগজ, User ID, PIN বা Password নেওয়া হয় না।</p>
      </Fold>

      <Source job={job} guide={guide} />
    </Shell>
  );
}
