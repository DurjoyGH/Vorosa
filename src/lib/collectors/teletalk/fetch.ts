import { HttpError, request, type RequestOptions } from "@/lib/http";
import { TELETALK_ORIGIN } from "./constants";

export interface TeletalkClientOptions {
  fetchImpl?: typeof fetch;
  /** Minimum pause between request starts, to stay gentle on the source. */
  minIntervalMs?: number;
}

/**
 * Per-job requests are kept short because the scheduler requeues a failed job
 * anyway. One job takes at most about 122 s (details 2 x 15, size 15, file 75),
 * which must fit between the cron budget and the platform's 300 s limit.
 */
export function createTeletalkClient({ fetchImpl, minIntervalMs = 150 }: TeletalkClientOptions = {}) {
  let nextSlot = 0;
  const throttled = async (url: string, options: RequestOptions) => {
    if (new URL(url).origin !== TELETALK_ORIGIN) throw new HttpError("Refused a URL outside the source's own host", { retryable: false });
    const now = Date.now();
    const slot = Math.max(now, nextSlot);
    nextSlot = slot + minIntervalMs;
    if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
    return request(url, { ...options, ...(fetchImpl ? { fetchImpl } : {}) });
  };

  return {
    async json(path: string, options: RequestOptions = {}): Promise<unknown> {
      const { bytes } = await throttled(`${TELETALK_ORIGIN}/api/v1/${path}`, { timeoutMs: 20_000, ...options });
      const text = new TextDecoder().decode(bytes);
      try {
        return JSON.parse(text);
      } catch {
        throw new HttpError(`Unexpected response from ${path.split("?")[0]}: ${text.slice(0, 60)}`, { retryable: false });
      }
    },
    size: async (url: string) => {
      const { headers } = await throttled(url, { method: "HEAD", timeoutMs: 15_000, retries: 0 });
      return Number(headers.get("content-length")) || null;
    },
    file: async (url: string) => (await throttled(url, { timeoutMs: 75_000, retries: 0, maxBytes: 25_000_000 })).bytes,
  };
}
