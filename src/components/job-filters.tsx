"use client";

import { Search } from "lucide-react";
import Form from "next/form";
import { EDUCATION_LABEL } from "@/lib/format";
import type { JobQuery } from "@/lib/jobs/query-params";

const submit = (event: React.ChangeEvent<HTMLSelectElement>) => event.currentTarget.form?.requestSubmit();

function Select({ label, name, value, options, wide }: { label: string; name: string; value: string; options: [string, string][]; wide?: boolean }) {
  return (
    <label className={`block min-w-0 text-[0.95rem] font-medium ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      {label}
      <select name={name} defaultValue={value} onChange={submit} className="field mt-1">
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Works as a plain GET form without JavaScript; selects apply immediately when it is available. */
export function JobFilters({ query, locations }: { query: JobQuery; locations: string[] }) {
  return (
    <Form action="/jobs" role="search" className="grid grid-cols-2 gap-3 rounded-xl border border-line bg-card p-4 sm:grid-cols-3 sm:gap-4 lg:grid-cols-1">
      <label className="block text-[0.95rem] font-medium col-span-2 sm:col-span-3 lg:col-span-1">
        পদ বা প্রতিষ্ঠানের নাম
        <span className="mt-1 flex gap-2">
          <input type="search" name="q" defaultValue={query.q} maxLength={100} placeholder="যেমন: অফিস সহায়ক" className="field min-w-0" />
          <button type="submit" className="btn-primary px-4" aria-label="খুঁজুন">
            <Search className="size-5" aria-hidden="true" />
          </button>
        </span>
      </label>
      <Select label="সাজান" name="sort" value={query.sort} options={[["latest", "নতুন প্রকাশিত আগে"], ["deadline", "শেষ তারিখ কাছে আগে"]]} />
      <Select
        label="আবেদনের শেষ সময়"
        name="deadline"
        value={query.deadline ?? ""}
        options={[["", "যেকোনো সময়"], ["3", "৩ দিনের মধ্যে"], ["7", "৭ দিনের মধ্যে"], ["15", "১৫ দিনের মধ্যে"], ["30", "৩০ দিনের মধ্যে"]]}
      />
      <Select
        wide
        label="প্রয়োজনীয় শিক্ষা"
        name="education"
        value={query.education ?? ""}
        options={[["", "সব যোগ্যতা"], ["hsc", EDUCATION_LABEL.hsc], ["ssc", EDUCATION_LABEL.ssc], ["class8", EDUCATION_LABEL.class8]]}
      />
      {locations.length > 0 && <Select wide label="স্থান" name="location" value={query.location ?? ""} options={[["", "সব স্থান"], ...locations.map((l): [string, string] => [l, l])]} />}
    </Form>
  );
}
