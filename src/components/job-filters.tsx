"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Select } from "@/components/select";
import { EDUCATION_LABEL } from "@/lib/format";

type Options = [value: string, text: string][];

const SORT: Options = [["latest", "নতুন প্রকাশিত আগে"], ["deadline", "শেষ তারিখ কাছে আগে"]];
const DEADLINE: Options = [["", "যেকোনো সময়"], ["3", "৩ দিনের মধ্যে"], ["7", "৭ দিনের মধ্যে"], ["15", "১৫ দিনের মধ্যে"], ["30", "৩০ দিনের মধ্যে"]];
const PUBLISHED: Options = [["", "যেকোনো সময়"], ["7", "গত ৭ দিনে"], ["30", "গত ৩০ দিনে"]];
const EDUCATION: Options = [["", "সব যোগ্যতা"], ["hsc", EDUCATION_LABEL.hsc], ["ssc", EDUCATION_LABEL.ssc], ["class8", EDUCATION_LABEL.class8]];

/** The page address is the only source of the chosen value, so the back button is always right. */
function Filter({ name, label, options }: { name: string; label: string; options: Options }) {
  const wanted = useSearchParams().get(name) ?? "";
  return <Select submitOnChange id={`filter-${name}`} name={name} label={label} options={options} value={options.some(([v]) => v === wanted) ? wanted : options[0]![0]} />;
}

/** Apart from the others because its options come from the database. */
export function LocationFilter({ locations }: { locations: string[] }) {
  if (locations.length === 0) return null;
  return (
    <div className="col-span-2 min-w-0 sm:col-span-1">
      <Filter name="location" label="স্থান" options={[["", "সব স্থান"], ...locations.map((l): [string, string] => [l, l])]} />
    </div>
  );
}

/** A GET form whose dropdowns apply at once. `children` is the last filter. */
export function JobFilters({ children }: { children?: ReactNode }) {
  const search = useSearchParams().get("q") ?? "";
  return (
    <Form action="/jobs" role="search" className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-3 sm:gap-4 lg:grid-cols-1">
      <label className="block text-[0.95rem] font-medium col-span-2 sm:col-span-3 lg:col-span-1">
        পদ বা প্রতিষ্ঠানের নাম
        <span className="mt-1 flex gap-2">
          <input key={search} type="search" name="q" defaultValue={search} maxLength={100} placeholder="যেমন: অফিস সহায়ক" className="field min-w-0" />
          <button type="submit" className="btn-primary px-4" aria-label="খুঁজুন">
            <Search className="size-5" aria-hidden="true" />
          </button>
        </span>
      </label>
      <Filter name="sort" label="সাজান" options={SORT} />
      <Filter name="deadline" label="আবেদনের শেষ সময়" options={DEADLINE} />
      <Filter name="published" label="প্রকাশের সময়" options={PUBLISHED} />
      <Filter name="education" label="প্রয়োজনীয় শিক্ষা" options={EDUCATION} />
      {children}
    </Form>
  );
}
