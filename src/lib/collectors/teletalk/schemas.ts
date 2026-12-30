import { z } from "zod";

/** Both endpoints answer HTTP 200 with the text "404 Not Found!" for unknown routes, so bodies are always validated. */
export const searchResponseSchema = z.object({
  status: z.literal("success"),
  count: z.number().int().nonnegative(),
  govtJobs: z.array(z.unknown()),
});

const optionalText = z.string().nullish();

/** Only identity fields are strict; everything else is cleaned during normalisation. */
export const listingItemSchema = z.object({
  job_primary_id: z.number().int().positive().nullish(),
  job_id: z.string().regex(/^GJOB/, "not a government job"),
  job_title: optionalText,
  job_title_bn: optionalText,
  vacancy: z.union([z.string(), z.number()]).nullish(),
  vacancy_not_specific: z.boolean().nullish(),
  application_site_url: optionalText,
  published_date: optionalText,
  deadline_date: optionalText,
  organization_id: z.number().int().positive().nullish(),
  job_location: optionalText,
  org_name: optionalText,
  org_name_bn: optionalText,
  short_name: optionalText,
});

export const detailsResponseSchema = z.object({
  status: z.literal("success"),
  details: z.object({
    min_age: z.number().nullish(),
    max_age: z.number().nullish(),
    advertisement_no: optionalText,
    advertisement_file: optionalText,
  }),
});
