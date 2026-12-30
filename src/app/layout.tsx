import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/motion/provider";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { DESCRIPTION, SITE_NAME, siteUrl, TAGLINE } from "@/lib/site";
import "./globals.css";

const anek = Anek_Bangla({ subsets: ["bengali", "latin"], variable: "--font-anek", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE_NAME} | এইচএসসি পাশে সরকারি চাকরি`, template: `%s | ${SITE_NAME}` },
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", siteName: SITE_NAME, locale: "bn_BD", title: `${SITE_NAME}: ${TAGLINE}`, description: DESCRIPTION },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#00423d", colorScheme: "light" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="bn" className={anek.variable}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <a href="#main" className="sr-only z-10 rounded-lg bg-brand px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
          মূল অংশে যান
        </a>
        <MotionProvider>
          <SiteHeader />
          <main id="main" className="flex-1 pb-16">
            {children}
          </main>
          <SiteFooter />
        </MotionProvider>
      </body>
    </html>
  );
}
