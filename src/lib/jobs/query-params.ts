import { z } from "zod";

const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const blankToUndefined = (v: unknown) => (first(v) === "" ? undefined : first(v));

const shape = {
  q: z.preprocess(first, z.string().trim().max(100).default("")),
  /** Closing within this many days. */
  deadline: z.preprocess(blankToUndefined, z.enum(["3", "7", "15", "30"]).optional()),
  /** Published within this many days, or announced for a coming day. */
  published: z.preprocess(blankToUndefined, z.enum(["7", "30"]).optional()),
  education: z.preprocess(blankToUndefined, z.enum(["class8", "ssc", "hsc"]).optional()),
  location: z.preprocess(blankToUndefined, z.string().trim().max(80).optional()),
  sort: z.preprocess(blankToUndefined, z.enum(["latest", "deadline"]).default("latest")),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(1000).default(1)),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).default(20)),
};

/** Strict: used by the API, which answers 400 for bad input. */
export const jobQuerySchema = z.object(shape);
export type JobQuery = z.infer<typeof jobQuerySchema>;

/** Lenient: used by pages, where one bad value should not break the whole view. */
export function parseJobQuery(params: Record<string, unknown>): JobQuery {
  const parsed = jobQuerySchema.safeParse(params);
  if (parsed.success) return parsed.data;
  const bad = new Set(parsed.error.issues.map((i) => String(i.path[0])));
  return jobQuerySchema.parse(Object.fromEntries(Object.entries(params).filter(([key]) => !bad.has(key))));
}
