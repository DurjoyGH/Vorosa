"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { bnNumber } from "@/lib/format";

/*
 * Ticks live only in this browser: for each job, the names of the ticked list entries. Nothing
 * typed, uploaded or personal is ever stored, and nothing is sent to the server.
 */
const keyOf = (jobId: string) => `bharosha:guide:${jobId}`;
const EMPTY = "[]";
const listeners = new Set<() => void>();
/** Keeps the ticks working for this visit when the browser refuses storage. */
const memory = new Map<string, string>();

function readRaw(jobId: string): string {
  try {
    return localStorage.getItem(keyOf(jobId)) ?? memory.get(jobId) ?? EMPTY;
  } catch {
    return memory.get(jobId) ?? EMPTY;
  }
}

function write(jobId: string, ticked: string[]) {
  const raw = JSON.stringify(ticked);
  memory.set(jobId, raw);
  try {
    if (ticked.length > 0) localStorage.setItem(keyOf(jobId), raw);
    else localStorage.removeItem(keyOf(jobId));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

const useTicked = (jobId: string) => parse(useSyncExternalStore(subscribe, () => readRaw(jobId), () => EMPTY));

/** A list entry that can be ticked off; the whole row is the target. */
export function CheckItem({ jobId, id, label, children }: { jobId: string; id: string; label: ReactNode; children?: ReactNode }) {
  const ticked = useTicked(jobId);
  const checked = ticked.includes(id);
  return (
    <label className="flex min-h-11 cursor-pointer gap-3 rounded-lg px-2 py-2.5 hover:bg-brand-soft/60">
      <input
        type="checkbox"
        checked={checked}
        onChange={() => write(jobId, checked ? ticked.filter((t) => t !== id) : [...ticked, id])}
        className="mt-0.5 size-6 shrink-0 accent-brand"
      />
      <span className="min-w-0">
        <span className={`block font-semibold ${checked ? "text-muted line-through decoration-1" : ""}`}>{label}</span>
        {children}
      </span>
    </label>
  );
}

/** How many of the given entries are ticked, with a way to start again. */
export function Progress({ jobId, ids, label }: { jobId: string; ids: string[]; label: string }) {
  const ticked = useTicked(jobId);
  const done = ids.filter((id) => ticked.includes(id)).length;
  return (
    <div>
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
        <p role="status">
          {label}: <strong>{bnNumber(ids.length)}টির মধ্যে {bnNumber(done)}টি</strong>
        </p>
        {done > 0 && (
          <button type="button" onClick={() => write(jobId, [])} className="min-h-11 font-medium text-brand underline underline-offset-4">
            টিকচিহ্ন মুছুন
          </button>
        )}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full origin-left bg-brand transition-transform duration-200" style={{ transform: `scaleX(${ids.length ? done / ids.length : 0})` }} />
      </div>
    </div>
  );
}
