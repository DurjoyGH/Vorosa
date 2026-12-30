import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobFilters, LocationFilter } from "@/components/job-filters";

let address = "";
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(address) }));
vi.mock("next/form", () => ({ default: "form" }));
const html = () => renderToStaticMarkup(createElement(JobFilters, null, createElement(LocationFilter, { locations: ["ঢাকা", "খুলনা"] })));
beforeEach(() => { address = ""; });

describe("job filters", () => {
  it("show what the page address says", () => {
    address = "published=7&q=অফিস&sort=deadline&education=ssc&location=খুলনা";
    for (const part of ['value="7" selected="">গত ৭ দিনে', 'value="অফিস"', 'value="deadline" selected', 'value="ssc" selected', 'value="খুলনা" selected']) expect(html()).toContain(part);
  });
  it("fall back to the first option for a missing or unknown value", () => {
    address = "sort=wrong&education=phd";
    expect(html()).toContain('value="latest" selected');
    expect(html().match(/<option value="" selected="">/g)).toHaveLength(4);
  });
});
