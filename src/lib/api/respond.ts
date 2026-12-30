import { NextResponse } from "next/server";
import { DatabaseError } from "@/lib/db/client";
import { redact } from "@/lib/errors";

type ErrorCode = "bad_request" | "unauthorized" | "not_found" | "conflict" | "unavailable" | "internal";

/** Short shared caching: long enough to absorb bursts, too short to show expired jobs. */
const PUBLIC_CACHE = "public, s-maxage=60, max-age=0, must-revalidate";

export function ok(data: unknown, meta?: Record<string, unknown>, init: { cache?: boolean; status?: number } = {}) {
  return NextResponse.json(
    { success: true, data, ...(meta ? { meta } : {}) },
    { status: init.status ?? 200, headers: { "Cache-Control": init.cache === false ? "no-store" : PUBLIC_CACHE } },
  );
}

export function fail(status: number, code: ErrorCode, message: string, details?: unknown) {
  return NextResponse.json(
    { success: false, error: { code, message, ...(details ? { details } : {}) } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/** Runs a handler, logging unexpected errors without leaking them to the client. */
export async function guarded(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    console.error("[api]", redact(error));
    return error instanceof DatabaseError
      ? fail(503, "unavailable", "The job database is temporarily unavailable")
      : fail(500, "internal", "Something went wrong");
  }
}
