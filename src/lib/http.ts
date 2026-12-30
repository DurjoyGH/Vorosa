export class HttpError extends Error {
  readonly status: number | null;
  readonly retryable: boolean;
  constructor(message: string, options: { status?: number; retryable: boolean }) {
    super(message);
    this.name = "HttpError";
    this.status = options.status ?? null;
    this.retryable = options.retryable;
  }
}

export interface RequestOptions {
  method?: "GET" | "HEAD";
  timeoutMs?: number;
  /** Extra attempts after the first one. */
  retries?: number;
  baseDelayMs?: number;
  maxBytes?: number;
  fetchImpl?: typeof fetch;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const USER_AGENT = "Mozilla/5.0 (compatible; GovJobCollector/1.0)";

async function readLimited(response: Response, maxBytes: number): Promise<Uint8Array> {
  const tooLarge = () => new HttpError(`Response is larger than ${maxBytes} bytes`, { retryable: false });
  if (Number(response.headers.get("content-length") ?? 0) > maxBytes) {
    await response.body?.cancel();
    throw tooLarge();
  }
  if (!response.body) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > maxBytes) throw tooLarge();
    chunks.push(chunk);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

/** Fetches a URL with a timeout, a size limit and exponential backoff for temporary failures. */
export async function request(url: string, options: RequestOptions = {}): Promise<{ bytes: Uint8Array; headers: Headers }> {
  const { method = "GET", timeoutMs = 20_000, retries = 3, baseDelayMs = 800, maxBytes = 5_000_000, fetchImpl = fetch } = options;
  for (let attempt = 0; ; attempt++) {
    try {
      // Redirects are refused: the collector must stay on the host it was given.
      const response = await fetchImpl(url, {
        method, redirect: "error", signal: AbortSignal.timeout(timeoutMs), headers: { "user-agent": USER_AGENT }, cache: "no-store",
      });
      if (!response.ok) {
        await response.body?.cancel();
        const retryable = response.status === 429 || response.status === 408 || response.status >= 500;
        throw new HttpError(`HTTP ${response.status}`, { status: response.status, retryable });
      }
      return { bytes: await readLimited(response, maxBytes), headers: response.headers };
    } catch (cause) {
      const error = cause instanceof HttpError ? cause : new HttpError(`Request failed: ${cause instanceof Error ? cause.message : cause}`, { retryable: true });
      if (!error.retryable || attempt >= retries) throw error;
      await wait(baseDelayMs * 2 ** attempt * (0.75 + Math.random() / 2));
    }
  }
}
