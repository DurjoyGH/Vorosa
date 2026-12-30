import Image from "next/image";
import { SITE_NAME } from "@/lib/site";

/** The brand mark and name, drawn as shapes so the Bengali lettering looks the same on every device. */
export function Logo({ className = "h-9 w-auto", onDark = false }: { className?: string; onDark?: boolean }) {
  return <Image src={onDark ? "/logo-light.svg" : "/logo.svg"} alt={SITE_NAME} width={1560} height={402} className={className} loading="eager" />;
}
