import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Select } from "@/components/select";
import { findByText, pressKey } from "@/components/select-keys";

const closed = { open: false, active: 1 };
const open = { open: true, active: 1 };

describe("dropdown keyboard", () => {
  it.each(["ArrowDown", "ArrowUp", "Enter", " "])("opens with %j on the chosen option", (key) => {
    expect(pressKey(key, closed, 4)).toEqual({ open: true, active: 1, choose: false });
  });
  it.each([["ArrowDown", 2], ["ArrowUp", 0], ["Home", 0], ["End", 3]])("moves with %s", (key, active) => {
    expect(pressKey(key, open, 4)).toEqual({ open: true, active, choose: false });
  });
  it("stops at both ends", () => {
    expect(pressKey("ArrowDown", { open: true, active: 3 }, 4)?.active).toBe(3);
    expect(pressKey("ArrowUp", { open: true, active: 0 }, 4)?.active).toBe(0);
  });
  it.each(["Enter", " ", "Tab"])("chooses with %j and closes", (key) => {
    expect(pressKey(key, open, 4)).toEqual({ open: false, active: 1, choose: true });
  });
  it("closes with Escape without choosing", () => {
    expect(pressKey("Escape", open, 4)).toEqual({ open: false, active: 1, choose: false });
  });
  it("leaves other keys to the page", () => {
    for (const key of ["Tab", "Escape", "a"]) expect(pressKey(key, closed, 4)).toBeNull();
  });
  it("finds options by typing, continuing after the current one", () => {
    const labels = ["সব যোগ্যতা", "এইচএসসি", "এসএসসি", "HSC"];
    expect(findByText(labels, "এস", 0)).toBe(2);
    expect(findByText(labels, "এ", 1)).toBe(2);
    expect(findByText(labels, "h", 0)).toBe(3);
    expect(findByText(labels, "ক", 0)).toBe(-1);
  });
});

it("is a plain select in the server's HTML, so forms work without JavaScript", () => {
  const html = renderToStaticMarkup(createElement(Select, { id: "s", label: "সাজান", name: "sort", value: "b", options: [["a", "এক"], ["b", "দুই"]] }));
  expect(html).toMatch(/<select[^>]*name="sort"/);
  expect(html).toMatch(/<option value="b" selected="">দুই/);
  expect(html).toMatch(/<label[^>]*for="s"/);
});
