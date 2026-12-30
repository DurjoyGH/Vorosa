import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ApplicationGuide } from "@/components/guide/application-guide";
import { buildGuide } from "@/lib/application-guide/extract-guide";
import { guideForJob, type JobGuide } from "@/lib/application-guide/for-job";
import { DISCLAIMER } from "@/lib/application-guide/labels";
import type { PublicJobWithGuide } from "@/lib/jobs/queries";
import { fixture } from "./helpers";

const NOW = new Date("2026-12-30T00:00:00Z");
const CIRCULAR = "https://alljobs.teletalk.com.bd/media/x.pdf";
const site = "https://bbs.teletalk.com.bd/";
const guide = (over: Partial<JobGuide> = {}): JobGuide => ({
  ...guideForJob(buildGuide(fixture("bbs"), "ocr", [], NOW), { applicationUrl: site, deadline: new Date("2026-12-31T11:00:00Z"), grade: 16, serial: 3 }),
  ...over,
});
const text = (g: JobGuide | null) => {
  const job = { id: "a".repeat(24), circularUrl: CIRCULAR, applicationUrl: site, sourceUrl: null, deadline: "2026-12-31T11:00:00.000Z", guide: g } as PublicJobWithGuide;
  return renderToStaticMarkup(createElement(ApplicationGuide, { job, now: NOW }));
};
const unknown = { value: null, state: "needs_review" as const, page: 3, confidence: 0 };

describe("the guide on the job page", () => {
  it("shows verified fee, code and image sizes with their source page", () => {
    const html = text(guide());
    for (const part of ["সহজ আবেদন গাইড", "আবেদন থেকে ফি জমা পর্যন্ত সবকিছু, ধাপে ধাপে বুঝে নিন।", "১১২ টাকা", "16222", "BBS", "৩০০ × প্রস্থ ৮০", "৭২ ঘণ্টার মধ্যে", `${CIRCULAR}#page=3`, DISCLAIMER, "Scan-derived", site]) expect(html).toContain(part);
  });

  it("never shows a value that was not verified, and says so", () => {
    const html = text(guide({ fee: unknown, feeOptions: [], reducedFee: null, sms: unknown, photoSize: unknown, photoMaxKb: null, signatureSize: unknown, signatureMaxKb: null, payWithinHours: unknown, state: "partially_verified", unverified: ["photo", "fee", "sms"] }));
    expect(html).not.toMatch(/১১২|৫৬ টাকা|16222|BBS|৩০০|৭২ ঘণ্টা/);
    expect(html).toContain("যাচাই করা যায়নি");
    expect(html).toContain("এই পদের আবেদন ফি মূল বিজ্ঞপ্তিতে দেখুন");
  });

  it("offers the fees to choose from when the post's own one is uncertain", () => {
    const tier = (from: number, to: number, total: number) => ({ group: "general" as const, scope: "serial" as const, ranges: [[from, to]] as [number, number][], fee: null, charge: null, total });
    const html = text(guide({ fee: unknown, feeOptions: [tier(1, 14, 112), tier(15, 17, 56)] }));
    expect(html).toContain("বিজ্ঞপ্তির ক্রমিক ১৫ থেকে ১৭");
    expect(html).toContain("নিশ্চিত হওয়া যায়নি");
  });

  it("plans for the earlier date when circular and listing differ", () => {
    const html = text(guide({ deadlineConflict: true, closesAt: { value: "2026-12-30T17:00:00+06:00", state: "verified", page: 3, confidence: 90 } }));
    expect(html).toContain("৩০ ডিসেম্বর ২০২৬, বিকাল ৫:০০");
  });

  it("names the listing as the source of a deadline the circular did not confirm", () => {
    expect(text(guide({ closesAt: unknown }))).toContain("Alljobs-এর তালিকা অনুযায়ী");
    expect(text(guide())).not.toContain("Alljobs-এর তালিকা অনুযায়ী");
  });

  it.each([["missing", null], ["unreliable", guide({ state: "needs_review" })]])("points to the circular when the guide is %s", (_, g) => {
    const html = text(g);
    for (const part of ["মূল বিজ্ঞপ্তিতে এগুলো খুঁজে নিন", DISCLAIMER, CIRCULAR, site]) expect(html).toContain(part);
    expect(html).not.toMatch(/16222|১১২/);
  });

  it("does not call an application complete because the form was submitted", () => {
    expect(text(guide())).toContain("শুধু ফরম জমা দিলে আবেদন সম্পূর্ণ হয় না।");
  });
});
