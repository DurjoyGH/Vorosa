import { afterEach, describe, expect, it, vi } from "vitest";
import { isAuthorized } from "@/lib/api/auth";
import { redact } from "@/lib/errors";
import { jobQuerySchema, parseJobQuery } from "@/lib/jobs/query-params";

afterEach(() => vi.unstubAllEnvs());

describe("query validation", () => {
  it("applies defaults", () => {
    expect(parseJobQuery({})).toEqual({ q: "", sort: "latest", page: 1, limit: 20 });
  });
  it.each([{ page: "0" }, { page: "x" }, { limit: "500" }, { sort: "$where" }, { deadline: "9999" }, { education: "phd" }, { q: "a".repeat(101) }])(
    "rejects %o", (params) => expect(jobQuerySchema.safeParse(params).success).toBe(false));
  it("falls back to defaults for page rendering instead of crashing", () => {
    expect(parseJobQuery({ page: "-3", sort: "nope", q: ["a", "b"] })).toMatchObject({ page: 1, sort: "latest", q: "a" });
  });
});

describe("cron authorization", () => {
  const req = (header?: string) => new Request("https://x.test/api/cron/collect", { headers: header ? { authorization: header } : {} });
  it("accepts only the exact bearer token", () => {
    vi.stubEnv("CRON_SECRET", "a-long-enough-secret-value");
    expect(isAuthorized(req("Bearer a-long-enough-secret-value"))).toBe(true);
    for (const h of [undefined, "Bearer wrong", "a-long-enough-secret-value", "Bearer "]) expect(isAuthorized(req(h))).toBe(false);
  });
  it("never authorises when no secret is configured", () => {
    vi.stubEnv("CRON_SECRET", "");
    expect(isAuthorized(req("Bearer "))).toBe(false);
  });
});

it("removes credentials from logged errors", () => {
  vi.stubEnv("CRON_SECRET", "topsecretvalue123");
  expect(redact(new Error("fail mongodb+srv://bob:hunter2@host/db with topsecretvalue123"))).toBe("fail mongodb+srv://***@host/db with ***");
});
