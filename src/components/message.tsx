import type { ReactNode } from "react";

/** Empty, not-found and error states share one plain layout: what happened, then what to do next. */
export function Message({ title, children, actions, as: Heading = "h2" }: { title: string; children: ReactNode; actions?: ReactNode; as?: "h1" | "h2" | "h3" }) {
  return (
    <div className="rounded-xl border border-line bg-card px-5 py-10 text-center sm:px-10">
      <Heading className="text-2xl font-bold">{title}</Heading>
      <div className="mx-auto mt-2 max-w-xl text-muted">{children}</div>
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
