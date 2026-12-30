import { describe, expect, it } from "vitest";
import { tableCells } from "@/lib/extractors/circular-table";
import { PX_PER_POINT } from "@/lib/ocr/page-image";
import { binarize, estimateSkew, type Gray, resizeTo, rotate, toGray, turn } from "@/lib/ocr/raster";
import { unreadShare } from "@/lib/ocr/read-page";
import { detectRules } from "@/lib/ocr/rules";

const white = (width: number, height: number): Gray => ({ width, height, data: new Uint8Array(width * height).fill(230) });
const fill = (g: Gray, x0: number, y0: number, x1: number, y1: number) => {
  for (let y = y0; y < y1; y++) g.data.fill(20, y * g.width + x0, y * g.width + x1);
};
/** A drawn page with a ruled table of 3 rows and 5 columns. */
function ruledPage(): Gray {
  const page = white(2480, 1600);
  for (const y of [300, 600, 900, 1200]) fill(page, 200, y, 2204, y + 4);
  for (const x of [200, 400, 900, 1200, 1500, 2200]) fill(page, x, 300, x + 4, 1204);
  return page;
}

describe("scan preparation", () => {
  it("converts one-bit and colour images to grey", () => {
    expect([...toGray({ width: 4, height: 1, kind: 1, data: [0b1010_0000] }).data]).toEqual([255, 0, 255, 0]);
    expect([...toGray({ width: 2, height: 1, kind: 2, data: [255, 255, 255, 0, 0, 0] }).data]).toEqual([255, 0]);
  });
  it("turns pages clockwise", () => {
    const g: Gray = { width: 2, height: 1, data: new Uint8Array([1, 2]) };
    expect(turn(g, 1)).toEqual({ width: 1, height: 2, data: new Uint8Array([1, 2]) });
    expect([...turn(g, 2).data]).toEqual([2, 1]);
    expect(turn(turn(g, 1), 3)).toEqual(g);
  });
  it("resizes to the requested width", () => {
    expect(resizeTo(white(1000, 500), 400)).toMatchObject({ width: 400, height: 200 });
  });
  it("measures and removes a tilt", () => {
    const tilted = rotate(ruledPage(), 1.5);
    const skew = estimateSkew(binarize(tilted));
    expect(Math.abs(skew + 1.5)).toBeLessThan(0.1);
    expect(tableCells(detectRules(binarize(rotate(tilted, skew)), PX_PER_POINT))).toHaveLength(3);
  });
  it("finds every cell of a ruled table", () => {
    const cells = tableCells(detectRules(binarize(ruledPage()), PX_PER_POINT));
    expect(cells.map((row) => row.length)).toEqual([5, 5, 5]);
  });
  it("reports ink that no recognised word covers", () => {
    const page = white(400, 200);
    fill(page, 20, 20, 60, 30);
    fill(page, 20, 120, 60, 130);
    const line = { box: { x0: 18, y0: 18, x1: 62, y1: 32 } };
    const ink = binarize(page);
    expect(unreadShare(ink, [line])).toBeCloseTo(0.5, 1);
    expect(unreadShare(ink, [line, { box: { x0: 18, y0: 118, x1: 62, y1: 132 } }])).toBe(0);
  });
});
