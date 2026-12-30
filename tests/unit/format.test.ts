import { describe, expect, it, vi } from "vitest";
import { resolveMongoUri } from "@/lib/db/client";
import { bnDate, bnNumber, bnTime, deadlineLabel } from "@/lib/format";

describe("Bengali formatting", () => {
  const deadline = new Date("2027-01-28T11:00:00Z");
  it("formats numbers, dates and times for Dhaka", () => {
    expect(bnNumber(23500)).toBe("২৩,৫০০");
    expect(bnDate(deadline)).toBe("২৮ জানুয়ারি ২০২৭");
    expect(bnTime(deadline)).toBe("বিকাল ৫:০০");
    expect(bnTime(new Date("2027-01-28T17:45:00Z"))).toBe("রাত ১১:৪৫");
  });
  it.each([
    ["2027-01-28T05:00:00Z", "আজই শেষ দিন"], ["2027-01-27T05:00:00Z", "আগামীকাল শেষ"],
    ["2027-01-18T05:00:00Z", "১০ দিন বাকি"], ["2027-01-29T05:00:00Z", "সময় শেষ"],
  ])("describes the deadline at %s", (now, label) => expect(deadlineLabel(deadline, new Date(now))).toBe(label));
  it("says so when there is no deadline", () => expect(deadlineLabel(null, deadline)).toBe("সময়সীমা উল্লেখ নেই"));
});

describe("resolveMongoUri", () => {
  const uri = "mongodb+srv://bob:p%40ss@c0.abc.mongodb.net/App?retryWrites=true";
  const srv = [{ name: "s0.abc.mongodb.net", port: 27017, priority: 0, weight: 0 }, { name: "evil.example.com", port: 27017, priority: 0, weight: 0 }];
  const fail = (code: string) => async () => { throw Object.assign(new Error(code), { code }); };
  it("keeps the URI when DNS works", async () => {
    expect(await resolveMongoUri(uri, { resolveSrv: vi.fn(), resolveTxt: async () => [["authSource=admin"]] })).toBe(uri);
  });
  it("builds a TLS host list when TXT queries are dropped, ignoring foreign hosts", async () => {
    expect(await resolveMongoUri(uri, { resolveSrv: (async () => srv) as never, resolveTxt: fail("ETIMEOUT") })).toBe(
      "mongodb://bob:p%40ss@s0.abc.mongodb.net:27017/App?retryWrites=true&tls=true&authSource=admin");
  });
  it("leaves plain URIs alone", async () => expect(await resolveMongoUri("mongodb://localhost/x")).toBe("mongodb://localhost/x"));
});
