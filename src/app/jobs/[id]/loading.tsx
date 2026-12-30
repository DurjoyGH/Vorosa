import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { LoadingNote, Skeleton } from "@/components/skeleton";

const ROWS = ["w-40", "w-16", "w-36", "w-56", "w-32", "w-48", "w-44"];

/** The shape of a job page: title, facts and the box with the application button. */
export default function Loading() {
  return (
    <div className="shell pt-6">
      <LoadingNote>চাকরির বিস্তারিত লোড হচ্ছে</LoadingNote>
      <Link href="/jobs" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-brand hover:underline">
        <ArrowLeft className="size-5" aria-hidden="true" /> সব চাকরি
      </Link>
      <div className="mt-2 grid items-start gap-8 lg:grid-cols-[1fr_20rem] 2xl:grid-cols-[1fr_24rem]" aria-hidden="true">
        <div className="min-w-0">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="mt-4 h-9 w-3/4 max-w-md" />
          <Skeleton className="mt-3 h-5 w-1/2 max-w-xs" />
          <Skeleton className="mt-5 h-5 w-2/3 max-w-sm" />
          <div className="mt-8 rounded-xl border border-line bg-card px-5 py-4">
            <Skeleton className="mt-1 h-6 w-36" />
            <div className="mt-2 divide-y divide-line">
              {ROWS.map((width) => (
                <div key={width} className="grid gap-2 py-4.5 sm:grid-cols-[13rem_1fr] sm:gap-4">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className={`h-4 ${width}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-card p-5">
          <Skeleton className="mb-4 h-7 w-36" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="mt-5 h-4 w-3/4" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </div>
  );
}
