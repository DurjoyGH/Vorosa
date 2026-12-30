import type { ReactNode } from "react";

export interface TextSection {
  id: string;
  title: string;
  body: ReactNode;
}

/** Long text made easy to scan: the short version first, then titled sections with a list of contents. */
export function TextPage({ title, lead, updated, summary, sections }: { title: string; lead: string; updated?: string; summary?: ReactNode[]; sections: TextSection[] }) {
  return (
    <div className="shell pt-8">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 max-w-2xl text-lg text-muted">{lead}</p>
      {updated && <p className="mt-2 text-[0.95rem] text-muted">সর্বশেষ হালনাগাদ: {updated}</p>}
      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:gap-12 2xl:grid-cols-[17rem_minmax(0,1fr)_24rem]">
        <nav aria-labelledby="contents" className="lg:row-span-2 rounded-xl border border-line bg-card p-4 lg:sticky lg:top-6">
          <h2 id="contents" className="px-2 font-bold">
            এই পাতায় যা আছে
          </h2>
          <ul className="mt-1">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="flex min-h-11 items-center rounded-lg px-2 py-1.5 text-brand hover:bg-brand-soft">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        {summary && (
          <section aria-labelledby="summary" className="rounded-xl bg-brand-soft p-5 sm:p-6 lg:col-start-2 2xl:sticky 2xl:top-6 2xl:col-start-3">
            <h2 id="summary" className="text-xl font-bold">
              সংক্ষেপে
            </h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-brand">
              {summary.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </section>
        )}
        <div className="min-w-0 max-w-4xl lg:col-start-2 2xl:row-start-1">
          <div className="space-y-8">
            {sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-title`}>
                <h2 id={`${s.id}-title`} className="text-xl font-bold">
                  {s.title}
                </h2>
                <div className="mt-2 space-y-3 [&_a]:font-medium [&_a]:text-brand [&_a]:underline [&_a]:underline-offset-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-5 [&_ul]:marker:text-brand">{s.body}</div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
