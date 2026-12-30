/** A grey bar or shape in the place of something still loading. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span data-skeleton="" aria-hidden="true" className={`block animate-pulse rounded bg-line ${className}`} />;
}

/** Says aloud what the grey shapes show. */
export function LoadingNote({ children }: { children: string }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  );
}

/** The place of a labelled dropdown or text field. */
export function FieldSkeleton({ label, className = "" }: { label: string; className?: string }) {
  return (
    <div className={`min-w-0 ${className}`} aria-hidden="true">
      <span className="block text-[0.95rem] font-medium">{label}</span>
      <Skeleton className="mt-1 h-12 rounded-lg" />
    </div>
  );
}
