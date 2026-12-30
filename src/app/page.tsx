import { Suspense } from "react";
import { ExternalLink } from "@/components/external-link";
import { Categories, Closing, Faq, GuideBanner, Hero, HowItWorks, LatestHeading, Statistics, WhyUs } from "@/components/home/sections";
import { JobCardGrid, JobCardSkeleton } from "@/components/job-card";
import { Message } from "@/components/message";
import { Reveal } from "@/components/motion/reveal";
import { loadExampleGuide, loadJobs, loadStats } from "@/lib/data";
import { parseJobQuery } from "@/lib/jobs/query-params";
import { SOURCE_NAME, SOURCE_URL } from "@/lib/site";

const LATEST_JOBS = 6;

const StatisticsSection = async () => <Statistics stats={await loadStats()} />;
const CategoriesSection = async () => <Categories stats={await loadStats()} />;
const WhyUsSection = async () => <WhyUs stats={await loadStats()} />;
const GuideSection = async () => <GuideBanner example={await loadExampleGuide()} />;

async function LatestJobs() {
  const { jobs } = await loadJobs(parseJobQuery({ limit: String(LATEST_JOBS) }));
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
  return <JobCardGrid jobs={jobs} now={new Date()} />;
}

export default function HomePage() {
  return (
    // White down to the footer, unlike the grey of the other pages.
    <div className="-mb-16 bg-card pb-16">
      <Hero />
      <Suspense fallback={<Statistics />}>
        <StatisticsSection />
      </Suspense>
      <div className="shell mt-10 space-y-12 sm:space-y-14">
        <Suspense fallback={<Categories />}>
          <CategoriesSection />
        </Suspense>
        <section aria-labelledby="latest">
          <LatestHeading />
          <Suspense fallback={<JobCardSkeleton cards={LATEST_JOBS} />}>
            <LatestJobs />
          </Suspense>
        </section>
        <HowItWorks />
        <Suspense fallback={<GuideBanner />}>
          <GuideSection />
        </Suspense>
        <Suspense fallback={<WhyUs />}>
          <WhyUsSection />
        </Suspense>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-8">
          <Faq />
          <Reveal>
            <Closing />
          </Reveal>
        </div>
      </div>
    </div>
  );
}
