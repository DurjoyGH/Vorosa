import { createElement, type ComponentProps, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import FaqPage from "@/app/faq/page";
import { Categories, Closing, Faq, GuideBanner, Hero, HowItWorks, Statistics, WhyUs } from "@/components/home/sections";
import { JobCard } from "@/components/job-card";
import { SiteFooter } from "@/components/site-chrome";
import { SiteNav } from "@/components/site-nav";
import type { JobStats, PublicJob } from "@/lib/jobs/queries";
import { TAGLINE } from "@/lib/site";

vi.mock("next/navigation", () => ({ usePathname: () => "/about" }));
const NOW = new Date("2026-12-30T00:00:00Z");
const html = <P extends object>(component: FunctionComponent<P>, props: P) => renderToStaticMarkup(createElement(component, props));
const stats: JobStats = { totalEligible: 90, openEligible: 68, openVacancies: 500, recentlyAdded: 4, byEducation: { hsc: 31, ssc: 25, class8: 9 }, applyingNow: 61, publishedThisWeek: 23, closingThisWeek: 12, underReview: 152, lastCollectedAt: NOW.toISOString() };
const job = { id: "a".repeat(24), title: "Office Support Staff", titleBn: "অফিস সহায়ক", organization: "BBS", organizationBn: "পরিসংখ্যান ব্যুরো", vacancy: 6, minimumEducation: "ssc", publishedAt: "2026-12-10T00:00:00Z", deadline: "2027-01-10T11:00:00Z", status: "active", scanDerived: true } as PublicJob;

const textOf = (markup: string) => markup.replace(/<[^>]+>/g, "").replace(/&nbsp;|\s+/g, " ").trim();

describe("landing page", () => {
  it("opens with tagline, picture, search and a way to browse", () => {
    const page = html(Hero, {});
    for (const part of ["<img", 'role="search"', 'name="q"', 'href="/jobs"']) expect(page).toContain(part);
    expect([...page.matchAll(/<h1[^>]*>(.*?)<\/h1>/g)].map((m) => textOf(m[1]!))).toEqual([TAGLINE]);
    expect(page.indexOf("<img")).toBeLessThan(page.indexOf("<h1")); // on phones the picture comes first
    expect(page).not.toContain("#statistics"); // no scroll button over the picture
  });

  it("shows the four real counts, exactly and without a plus sign", () => {
    const page = textOf(html(Statistics, { stats }));
    for (const part of ["মোট চাকরি৬৮", "আবেদন চলছে৬১", "নতুন চাকরি২৩", "এইচএসসি যোগ্যতার চাকরি৩১"]) expect(page).toContain(part);
    expect(page).not.toContain("+");
  });

  it("links every category to the list its count comes from", () => {
    const page = html(Categories, { stats });
    for (const part of ['href="/jobs"', 'href="/jobs?published=7"', 'href="/jobs?deadline=7&amp;sort=deadline"', 'href="/jobs?education=ssc"', 'href="/jobs?education=class8"', "৬৮টি", "২৩টি", "১২টি", "২৫টি", "৯টি"]) expect(page).toContain(part);
  });

  it("shows deadline and a details button that names the job", () => {
    const page = html(JobCard, { job, now: NOW });
    for (const part of ["অফিস সহায়ক", "পরিসংখ্যান ব্যুরো", "১০ জানুয়ারি ২০২৭", "১১ দিন বাকি", "বিস্তারিত দেখুন", `href="/jobs/${job.id}"`, "Scan-derived"]) expect(page).toContain(part);
    expect(html(JobCard, { job: { ...job, deadline: null }, now: NOW })).toContain("সময়সীমা উল্লেখ নেই");
  });

  it("leads to a real guide and says which job it belongs to", () => {
    const page = html(GuideBanner, { example: job });
    for (const part of ["সহজ আবেদন গাইড", "অফিস সহায়ক", `href="/jobs/${job.id}#guide"`, "ফি ও SMS"]) expect(page).toContain(part);
  });

  it("does not promise a guide when none is verified", () => {
    const page = html(GuideBanner, { example: null });
    expect(page).toContain('href="/jobs"');
    expect(page).not.toMatch(/#guide|উদাহরণ/);
  });

  it("explains the four steps, the reasons and what is missing, then asks to search", () => {
    const steps = html(HowItWorks, {});
    const at = ["চাকরি খুঁজুন", "যোগ্যতা যাচাই করুন", "আবেদন গাইড অনুসরণ করুন", "আবেদন সম্পন্ন করুন"].map((t) => steps.indexOf(t));
    expect(at.every((n, i) => n > (at[i - 1] ?? -1))).toBe(true);
    const why = html(WhyUs, { stats });
    for (const part of ['id="verification"', "মূল বিজ্ঞপ্তি", "বাংলা", "১৫২"]) expect(why).toContain(part);
    expect(textOf(html(Closing, {}))).toContain("আপনার যোগ্যতার চাকরিটি আজই খুঁজে নিন।");
  });

  it("answers a few questions and links to all of them", () => {
    const short = html(Faq, {});
    expect(short.match(/<details/g)).toHaveLength(3);
    expect(short).toContain('href="/faq"');
    const full = html(FaqPage, {});
    expect(full.match(/<details/g)!.length).toBeGreaterThanOrEqual(7);
    expect(full.match(/<h1/g)).toHaveLength(1);
    for (const part of ["এইচএসসি", "আবেদন ফি", "কাগজ", "টেলিটক"]) expect(full).toContain(part);
  });

  it("names the original source in the footer and says the site is not official", () => {
    const footer = html(SiteFooter as FunctionComponent<ComponentProps<typeof SiteFooter>>, {});
    for (const part of ["মূল উৎস", "alljobs.teletalk.com.bd", "/about", "/contact", "/privacy", "/terms", "সরকারি ওয়েবসাইট নয়"]) expect(footer).toContain(part);
  });

  it("marks the current page in the menu", () => {
    const menu = html(SiteNav, {});
    expect(menu).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/about"/);
    for (const part of ['href="/"', 'href="/jobs"', 'href="/#guide-preview"', 'href="/contact"']) expect(menu).toContain(part);
    expect(menu).not.toMatch(/<a[^>]*aria-current="page"[^>]*href="\/"/);
  });
});
