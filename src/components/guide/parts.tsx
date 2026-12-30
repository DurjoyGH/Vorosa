import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import type { ImageSize } from "@/lib/application-guide/types";
import { bnDigits, bnNumber } from "@/lib/format";

/** Opens the circular at the page an instruction was read from. */
export function PageLink({ url, page }: { url: string | null; page: number }) {
  const text = `পৃষ্ঠা ${bnNumber(page)}`;
  if (!url) return <span className="text-[0.95rem] text-muted">{text}</span>;
  return (
    <a href={`${url}#page=${page}`} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 shrink-0 items-center text-[0.95rem] whitespace-nowrap font-medium text-brand underline underline-offset-4">
      <span className="sr-only">বিজ্ঞপ্তির </span>
      {text}
      <span className="sr-only"> (নতুন ট্যাবে খুলবে)</span>
    </a>
  );
}

/** An image's frame, drawn in its real proportions inside a box of fixed height. */
export function ImageFrame({ size: { width, height } }: { size: ImageSize }) {
  const wide = width > height * 1.5;
  return (
    <div className="flex items-center justify-center rounded border-2 border-dashed border-brand bg-card text-sm font-semibold text-brand" style={{ aspectRatio: `${width} / ${height}`, [wide ? "width" : "height"]: "85%" }}>
      {bnDigits(width)} × {bnDigits(height)}
    </div>
  );
}

/** A part of the guide that can be folded away. */
export function Fold({ id, title, note, open = true, children }: { id: string; title: string; note?: ReactNode; open?: boolean; children: ReactNode }) {
  return (
    <details id={id} open={open} className="group scroll-mt-4 border-t border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 hover:bg-brand-soft/60 [&::-webkit-details-marker]:hidden">
        <span>
          <h3 className="text-xl font-bold">{title}</h3>
          {note && <span className="block text-[0.95rem] text-muted">{note}</span>}
        </span>
        <ChevronDown className="size-6 shrink-0 text-brand transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="px-5 pb-6">{children}</div>
    </details>
  );
}

/** Says that something could not be confirmed, and where to read it instead. */
export function Unconfirmed({ children, url, page }: { children: ReactNode; url: string | null; page?: number }) {
  return (
    <p className="rounded-lg bg-amber-soft px-4 py-3 text-amber">
      <strong>যাচাই করা যায়নি:</strong> {children} {page ? <PageLink url={url} page={page} /> : null}
    </p>
  );
}
