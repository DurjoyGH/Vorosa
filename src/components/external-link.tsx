import { ExternalLink as Icon } from "lucide-react";
import type { ReactNode } from "react";

export function ExternalLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={className}>
      {children}
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="sr-only">(নতুন ট্যাবে খুলবে)</span>
    </a>
  );
}
