import { createElement, type FunctionComponent } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AboutPage from "@/app/about/page";
import ContactPage from "@/app/contact/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import { SiteFooter } from "@/components/site-chrome";
import { TOPICS } from "@/lib/contact/fields";

vi.mock("@/app/contact/actions", () => ({ sendMessage: async (state: unknown) => state }));
const html = (page: FunctionComponent) => renderToStaticMarkup(createElement(page));

describe("information pages", () => {
  it.each([["about", AboutPage], ["contact", ContactPage], ["privacy", PrivacyPage], ["terms", TermsPage]])("%s has one main heading and working in-page links", (_, page) => {
    const markup = html(page);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const [, id] of markup.matchAll(/href="#([^"]+)"/g)) expect(markup).toContain(`id="${id}"`);
  });

  it.each([["about", AboutPage], ["privacy", PrivacyPage], ["terms", TermsPage]])("%s begins with a short version", (_, page) => {
    expect(html(page)).toMatch(/<h2 id="summary"[^>]*>সংক্ষেপে<\/h2><ul[^>]*>(<li>[^<]+<\/li>){3,}/);
  });

  it("privacy policy states what is kept, for how long, and that ticks stay in the browser", () => {
    const markup = html(PrivacyPage);
    for (const part of ["ইমেইল বা মোবাইল নম্বর", "১ বছর", "ব্রাউজারে", "কুকি", "আইপি", "/contact"]) expect(markup).toContain(part);
  });

  it("terms say the site is not a government service and takes no money", () => {
    const markup = html(TermsPage);
    for (const part of ["সরকারি ওয়েবসাইট নয়", "কোনো টাকা", "মূল বিজ্ঞপ্তি", "/privacy"]) expect(markup).toContain(part);
  });

  it("contact page offers every topic, warns about secrets and works without JavaScript", () => {
    const markup = html(ContactPage);
    for (const label of Object.values(TOPICS)) expect(markup).toContain(label);
    for (const part of ["পাসওয়ার্ড", 'name="name"', 'name="replyTo"', 'name="message"', "<select", "/privacy"]) expect(markup).toContain(part);
  });

  it("every page can be reached from the footer", () => {
    for (const path of ["/about", "/contact", "/privacy", "/terms"]) expect(html(SiteFooter)).toContain(`href="${path}"`);
  });
});
