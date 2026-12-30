import type { ReactNode } from "react";

/** The jobs page around its filters and results, shared with its loading state. */
export function JobsFrame({ filters, children }: { filters: ReactNode; children: ReactNode }) {
  return (
    <div className="shell pt-8">
      <h1 className="text-3xl font-bold">সরকারি চাকরি</h1>
      <p className="mt-1 text-muted">সর্বোচ্চ এইচএসসি যোগ্যতায় আবেদন করা যায়, এমন চলমান পদ।</p>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[18rem_1fr] 2xl:grid-cols-[20rem_1fr]">
        {filters}
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
