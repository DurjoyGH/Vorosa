import { describe, expect, it } from "vitest";
import { type PageLayout, parsePositions, positionsFromRows, tableCells } from "@/lib/extractors/circular-table";

const COLUMNS = [0, 30, 150, 200, 260, 500];
const ROWS = [500, 450, 400, 350];

/** A ruled table; `skip` leaves out one horizontal border inside one column. */
function table(skip: { column: number; y: number }[] = [], extra: { column: number; y: number }[] = []): PageLayout {
  const line = (c: number, y: number) => ({ y, from: COLUMNS[c]!, to: COLUMNS[c + 1]! });
  return {
    items: [],
    vertical: COLUMNS.map((x) => ({ x, from: 350, to: 500 })),
    horizontal: [
      ...ROWS.flatMap((y) => COLUMNS.slice(0, -1).flatMap((_, c) => (skip.some((s) => s.column === c && s.y === y) ? [] : [line(c, y)]))),
      ...extra.map((e) => line(e.column, e.y)),
    ],
  };
}
const put = (page: PageLayout, column: number, y: number, text: string) => page.items.push({ text, x: COLUMNS[column]! + 4, y, width: 20 });

describe("table cells", () => {
  it("gives every row the whole of a cell that spans several rows", () => {
    const cells = tableCells(table([{ column: 4, y: 400 }]));
    expect(cells).toHaveLength(3);
    expect(cells[1]![4]).toEqual([{ left: 260, right: 500, top: 450, bottom: 350 }]);
    expect(cells[2]![4]).toEqual(cells[1]![4]);
    expect(cells[1]![3]).toEqual([{ left: 200, right: 260, top: 450, bottom: 400 }]);
  });

  it("does not hide a degree written in the lower half of a shared requirement", () => {
    const page = table([{ column: 4, y: 400 }]);
    for (const [i, y] of [425, 375].entries()) {
      put(page, 0, y, `${i + 1}`);
      put(page, 1, y, `Assistant ${i + 1}`);
      put(page, 2, y, "2");
    }
    put(page, 4, 440, "HSC pass");
    put(page, 4, 360, "or Bachelor degree");
    const positions = parsePositions([page]);
    expect(positions.map((p) => p.educationText)).toEqual(["HSC pass or Bachelor degree", "HSC pass or Bachelor degree"]);
  });

  it("keeps the vacancy of each office when one post is divided between offices", () => {
    const cells = tableCells(table([], [{ column: 2, y: 425 }]));
    expect(cells[1]![2]).toHaveLength(2);
    const [post] = positionsFromRows([[[["1"], ["Postman"], ["8", "3"], ["A", "B"], ["SSC pass"]]]]);
    expect(post).toMatchObject({ vacancy: null, vacancyParts: [8, 3] });
  });
});

describe("post titles", () => {
  const titled = (title: string) => positionsFromRows([[[["1"], [title], ["2"], ["x"], ["SSC pass"]]]])[0]!.title;
  it("ends the title where the pay grade or scale begins", () => {
    expect(titled("প্রধান সহকারী গ্রেড-১৩ বেতনস্কেল: ২৪,০০০-৫৮,০০০/-")).toBe("প্রধান সহকারী");
    expect(titled("অফিস সহায়ক টা: ২০,০০০-৪৮,৪০০/-")).toBe("অফিস সহায়ক");
  });
  it("keeps a job grade that belongs to the title", () => {
    expect(titled("ড্রাইভার গ্রেড-২ (গ্রেড-১৬)")).toBe("ড্রাইভার গ্রেড-২");
  });
});
