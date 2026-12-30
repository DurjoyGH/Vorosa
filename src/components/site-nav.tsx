"use client";

import { House, Mail, Menu } from "lucide-react";
import * as m from "motion/react-m";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";

const LINKS = [
  ["/", "হোম"],
  ["/jobs", "সব চাকরি"],
  ["/#guide-preview", "সহজ আবেদন গাইড"],
  ["/about", "আমাদের সম্পর্কে"],
] as const;

/** Links side by side on wide screens; a menu that also opens without JavaScript on small ones. */
export function SiteNav() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => menu.current?.removeAttribute("open");
  const current = (href: string) => (path === href ? ("page" as const) : undefined);
  const contact = (
    <Link href="/contact" onClick={close} aria-current={current("/contact")} className="btn-primary w-full lg:w-auto">
      <Mail className="size-5" aria-hidden="true" /> যোগাযোগ
    </Link>
  );
  return (
    <>
      <nav aria-label="প্রধান মেনু" className="hidden grow items-center gap-1 self-stretch font-medium lg:flex">
        <ul className="mx-auto flex gap-1 self-stretch">
          {LINKS.map(([href, text]) => (
            <li key={href} className="flex">
              <Link
                href={href}
                aria-current={current(href)}
                className="relative flex items-center gap-2 px-4 transition-colors hover:text-brand aria-[current=page]:font-semibold aria-[current=page]:text-brand"
              >
                {href === "/" && <House className="size-5" aria-hidden="true" />}
                {text}
                {/* Lies on the header's own bottom border, and slides to the next link when the page changes. */}
                {path === href && <m.span layoutId="nav-line" data-nav-line="" className="absolute inset-x-0 -bottom-px h-1 rounded-t-full bg-brand" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
              </Link>
            </li>
          ))}
        </ul>
        {contact}
      </nav>
      <details
        ref={menu}
        className="lg:hidden"
        onKeyDown={(event) => {
          if (event.key !== "Escape") return;
          close();
          menu.current?.querySelector("summary")?.focus();
        }}
      >
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg border border-line px-3 font-medium text-brand [&::-webkit-details-marker]:hidden">
          <Menu className="size-5" aria-hidden="true" /> মেনু
        </summary>
        <nav aria-label="প্রধান মেনু" className="absolute inset-x-0 top-full animate-drop border-b border-line bg-card px-4 pt-2 pb-4 shadow-lg shadow-brand-deep/15 sm:px-6">
          <ul className="mb-3">
            {LINKS.map(([href, text]) => (
              <li key={href}>
                <Link href={href} onClick={close} aria-current={current(href)} className="flex min-h-12 items-center rounded-lg px-3 text-lg font-medium hover:bg-brand-soft aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand">
                  {text}
                </Link>
              </li>
            ))}
          </ul>
          {contact}
        </nav>
      </details>
    </>
  );
}
