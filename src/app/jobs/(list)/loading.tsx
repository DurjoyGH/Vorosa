import { JobsFrame } from "@/app/jobs/(list)/frame";
import { JobListSkeleton } from "@/components/job-row";
import { FieldSkeleton } from "@/components/skeleton";

const FILTERS = ["সাজান", "আবেদনের শেষ সময়", "প্রকাশের সময়", "প্রয়োজনীয় শিক্ষা"];

export default function Loading() {
  return (
    <JobsFrame
      filters={
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-3 sm:gap-4 lg:grid-cols-1" aria-hidden="true">
          <FieldSkeleton label="পদ বা প্রতিষ্ঠানের নাম" className="col-span-2 sm:col-span-3 lg:col-span-1" />
          {FILTERS.map((label) => (
            <FieldSkeleton key={label} label={label} />
          ))}
        </div>
      }
    >
      <JobListSkeleton />
    </JobsFrame>
  );
}
