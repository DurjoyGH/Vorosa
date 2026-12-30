export const SITE_NAME = "ভরসা";
export const TAGLINE = "আপনার যোগ্যতা, আপনার সুযোগ, আপনার ভরসা।";
export const DESCRIPTION = "এইচএসসি, এসএসসি ও জেএসসি যোগ্যতায় আবেদন করা যায় এমন সরকারি চাকরির যাচাই করা বিজ্ঞপ্তি, এক জায়গায়।";
export const SOURCE_NAME = "Alljobs by Teletalk";
export const SOURCE_URL = "https://alljobs.teletalk.com.bd/jobs/government";

export function siteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return (configured || "http://localhost:3000").replace(/\/+$/, "");
}
