import { describe, expect, it } from "vitest";
import { applicationState, daysLeft, isExpired, parseSourceDate } from "@/lib/dates";

describe("parseSourceDate", () => {
  it("keeps exact instants", () => {
    expect(parseSourceDate("2027-01-28T11:00:00.000Z")?.toISOString()).toBe("2027-01-28T11:00:00.000Z");
  });
  it("reads a date-only deadline as the end of that day in Dhaka", () => {
    expect(parseSourceDate("2027-01-28", "end")?.toISOString()).toBe("2027-01-28T17:59:59.999Z");
    expect(parseSourceDate("2027-01-28", "start")?.toISOString()).toBe("2027-01-27T18:00:00.000Z");
  });
  it("reads a time without an offset as Dhaka time", () => {
    expect(parseSourceDate("2027-01-28T17:00:00")?.toISOString()).toBe("2027-01-28T11:00:00.000Z");
  });
  it.each([null, undefined, "", "soon", "2027-13-45", "2027-02-30", 0, "0001-01-01T00:00:00Z"])("returns null for %s", (v) => {
    expect(parseSourceDate(v)).toBeNull();
  });
});

describe("expiry", () => {
  const deadline = new Date("2027-01-28T11:00:00Z"); // 5 pm in Dhaka
  it("expires exactly after the deadline instant", () => {
    expect(isExpired(deadline, new Date("2027-01-28T10:59:59Z"))).toBe(false);
    expect(isExpired(deadline, new Date("2027-01-28T11:00:01Z"))).toBe(true);
  });
  it("never expires a job without a deadline", () => {
    expect(isExpired(null, new Date("2099-01-01"))).toBe(false);
  });
  it("counts days by the Dhaka calendar, not UTC", () => {
    // 23:30 UTC on the 26th is already the 27th in Dhaka.
    expect(daysLeft(deadline, new Date("2027-01-26T23:30:00Z"))).toBe(1);
    expect(daysLeft(deadline, new Date("2027-01-26T17:30:00Z"))).toBe(2);
  });
  it("reports the application state", () => {
    const opens = new Date("2027-01-01T04:00:00Z");
    expect(applicationState(opens, deadline, new Date("2026-12-31T00:00:00Z"))).toBe("upcoming");
    expect(applicationState(opens, deadline, new Date("2027-01-05T00:00:00Z"))).toBe("open");
    expect(applicationState(opens, deadline, new Date("2027-01-27T00:00:00Z"))).toBe("closing_soon");
    expect(applicationState(opens, deadline, new Date("2027-01-29T00:00:00Z"))).toBe("closed");
  });
});
