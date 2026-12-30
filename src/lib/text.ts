const BENGALI_ZERO = 0x09e6;

export const toAsciiDigits = (s: string) => s.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - BENGALI_ZERO));

/** Trimmed string, or null when the source left the field blank. */
export function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFC").replace(/[\u0000-\u001f\u007f\s]+/g, " ").trim();
  return text === "" ? null : text;
}

/** Returns a normalised http(s) URL, or null for anything unsafe or malformed. */
export function safeHttpUrl(value: unknown): string | null {
  const text = cleanText(value);
  if (!text || !/^https?:\/\//i.test(text)) return null;
  try {
    const url = new URL(text);
    if (url.username || url.password || !url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}
