import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import JobLoading from "@/app/jobs/[id]/loading";
import JobsLoading from "@/app/jobs/(list)/loading";
import { Categories, GuideBanner, Statistics, WhyUs } from "@/components/home/sections";
import { CountUp } from "@/components/motion/count-up";
import { Reveal } from "@/components/motion/reveal";
import { whenSeen } from "@/components/motion/when-seen";
import { SiteNav } from "@/components/site-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/about" }));

const textOf = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
type Entry = { isIntersecting: boolean; boundingClientRect: { top: number } };

describe("whenSeen", () => {
  let report: (entry: Entry) => void;
  const disconnect = vi.fn();
  beforeEach(() => {
    disconnect.mockClear();
    vi.stubGlobal("innerHeight", 800);
    vi.stubGlobal("IntersectionObserver", class {
      constructor(callback: (entries: Entry[]) => void) { report = (entry) => callback([entry]); }
      observe() {}
      disconnect = disconnect;
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const watch = () => {
    const calls: string[] = [];
    const stop = whenSeen({} as Element, { waiting: () => calls.push("waiting"), seen: () => calls.push("seen") });
    return { calls, stop };
  };

  it("lets what lies below the screen wait, and shows it once when reached", () => {
    const { calls } = watch();
    report({ isIntersecting: false, boundingClientRect: { top: 1200 } });
    expect(calls).toEqual(["waiting"]);
    report({ isIntersecting: false, boundingClientRect: { top: 900 } });
    report({ isIntersecting: true, boundingClientRect: { top: 700 } });
    expect(calls).toEqual(["waiting", "seen"]);
    expect(disconnect).toHaveBeenCalledOnce();
  });

  it("never touches what the visitor can already see or has passed", () => {
    for (const top of [100, 790, -2000]) {
      const { calls } = watch();
      report({ isIntersecting: top > 0, boundingClientRect: { top } });
      expect(calls).toEqual([]);
    }
    expect(disconnect).toHaveBeenCalledTimes(3);
  });

  it("shows waiting content when the visitor jumped past it", () => {
    const { calls } = watch();
    report({ isIntersecting: false, boundingClientRect: { top: 1200 } });
    report({ isIntersecting: false, boundingClientRect: { top: -400 } });
    expect(calls).toEqual(["waiting", "seen"]);
  });

  it("stops watching when asked", () => {
    watch().stop();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});

describe("animated parts without JavaScript", () => {
  it("are fully visible in the server's HTML", () => {
    const page = renderToStaticMarkup(createElement(Reveal, { as: "li", className: "card" }, "চাকরি"));
    expect(page).toMatch(/^<li[^>]*class="card"[^>]*>চাকরি<\/li>$/);
    expect(page).not.toMatch(/opacity:0|translate/);
  });
  it("contain the real number, not a starting zero", () => {
    expect(textOf(renderToStaticMarkup(createElement(CountUp, { value: 1250 })))).toBe("১,২৫০");
  });
  it("draw the menu line under the current page only", () => {
    const menu = renderToStaticMarkup(createElement(SiteNav));
    expect(menu.match(/data-nav-line/g)).toHaveLength(1);
    expect(menu).toMatch(/<a[^>]*href="\/about"[^>]*>[^<]*<span[^>]*data-nav-line/);
  });
});

describe("skeletons", () => {
  it("show the finished frame with only the unknown parts missing", () => {
    const frames: [string, string][] = [
      [renderToStaticMarkup(createElement(Statistics)), "আবেদন চলছে"],
      [renderToStaticMarkup(createElement(Categories)), "এসএসসি যোগ্যতা"],
      [renderToStaticMarkup(createElement(WhyUs)), "নিয়মিত আপডেট"],
      [renderToStaticMarkup(createElement(GuideBanner)), "সহজ আবেদন গাইড"],
    ];
    for (const [page, label] of frames) {
      expect(page).toContain(label);
      expect(page).toContain('aria-busy="true"');
      expect(page).toContain("data-skeleton");
      expect(textOf(page)).not.toMatch(/[০-৯]/);
    }
  });
  it("say aloud that a page is loading", () => {
    for (const loading of [JobLoading, JobsLoading]) {
      const page = renderToStaticMarkup(createElement(loading));
      expect(page).toContain('role="status"');
      expect(page).toContain("data-skeleton");
      expect(textOf(page)).toContain("লোড হচ্ছে");
    }
  });
});
