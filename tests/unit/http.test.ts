import { describe, expect, it, vi } from "vitest";
import { HttpError, request } from "@/lib/http";
import { createTeletalkAdapter } from "@/lib/collectors/teletalk/adapter";

const fast = { baseDelayMs: 1 };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe("request", () => {
  it("retries temporary failures and then succeeds", async () => {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("socket closed"))
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(new Response("ok"));
    const body = await request("https://example.com/", { ...fast, fetchImpl });
    expect(new TextDecoder().decode(body.bytes)).toBe("ok");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
  it("does not retry a permanent error", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () => new Response("no", { status: 404 }));
    await expect(request("https://example.com/", { ...fast, fetchImpl })).rejects.toMatchObject({ status: 404, retryable: false });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
  it("gives up after the configured retries", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async () => new Response("", { status: 500 }));
    await expect(request("https://example.com/", { ...fast, retries: 2, fetchImpl })).rejects.toBeInstanceOf(HttpError);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
  it("times out a stalled server", async () => {
    const fetchImpl: typeof fetch = (_url, init) =>
      new Promise((_, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason)));
    await expect(request("https://example.com/", { ...fast, retries: 0, timeoutMs: 20, fetchImpl })).rejects.toMatchObject({ retryable: true });
  });
  it("stops reading an oversized body", async () => {
    const fetchImpl: typeof fetch = async () => new Response(new Uint8Array(5000));
    await expect(request("https://example.com/", { ...fast, maxBytes: 1000, fetchImpl })).rejects.toMatchObject({ retryable: false });
  });
});

describe("Teletalk adapter", () => {
  const item = (id: number) => ({
    job_primary_id: id, job_id: `GJOB${id}`, job_title: `Post ${id}`, org_name: "Office", organization_id: 1,
    published_date: "2026-12-01T04:00:00.000Z", deadline_date: "2027-01-28T11:00:00.000Z", vacancy: "01",
  });
  const paged = (total: number, extra: unknown[] = []) =>
    vi.fn<typeof fetch>(async (input) => {
      const page = Number(new URL(String(input)).searchParams.get("page"));
      const all = Array.from({ length: total }, (_, i) => item(i + 1));
      return json({ status: "success", count: total, govtJobs: [...all.slice((page - 1) * 20, page * 20), ...(page === 1 ? extra : [])] });
    });

  it("walks every page", async () => {
    const fetchImpl = paged(45);
    const result = await createTeletalkAdapter({ fetchImpl, minIntervalMs: 0 }).fetchListings();
    expect(result.listings).toHaveLength(45);
    expect(result).toMatchObject({ fetched: 45, invalid: 0, complete: true });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });
  it("skips malformed records without losing the rest", async () => {
    const result = await createTeletalkAdapter({ fetchImpl: paged(3, [null, { job_id: "PJOB9" }]), minIntervalMs: 0 }).fetchListings();
    expect(result.listings).toHaveLength(3);
    expect(result.invalid).toBe(2);
  });
  it("rejects the source's '404 Not Found!' body that arrives with HTTP 200", async () => {
    const fetchImpl: typeof fetch = async () => new Response("404 Not Found!");
    await expect(createTeletalkAdapter({ fetchImpl, minIntervalMs: 0 }).fetchListings()).rejects.toThrow(/unexpected response/i);
  });
  it("only downloads circulars from the source's own host", async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    await expect(createTeletalkAdapter({ fetchImpl }).downloadCircular("https://evil.example/a.pdf")).rejects.toThrow(/refused/i);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
