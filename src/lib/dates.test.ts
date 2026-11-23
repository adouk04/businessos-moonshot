import { describe, expect, it } from "vitest";
import { formatCalendarDate, formatDateTime, todayIn } from "./dates";

describe("formatDateTime", () => {
  it("renders in the business timezone, not UTC", () => {
    // 02:30 UTC on Nov 23 is still Nov 22 in Los Angeles (UTC-8).
    expect(formatDateTime("2026-11-23T02:30:00Z", "America/Los_Angeles")).toBe("Sun, Nov 22, 2026, 6:30 PM");
    expect(formatDateTime("2026-11-23T02:30:00Z", "America/New_York")).toBe("Sun, Nov 22, 2026, 9:30 PM");
  });
});

describe("formatCalendarDate", () => {
  it("never shifts a date-only value", () => {
    expect(formatCalendarDate("2026-12-01")).toBe("Dec 1, 2026");
    expect(formatCalendarDate("2026-01-01")).toBe("Jan 1, 2026");
  });

  it("rejects non-date strings", () => {
    expect(() => formatCalendarDate("12/01/2026")).toThrow(TypeError);
  });
});

describe("todayIn", () => {
  it("uses the local calendar day of the timezone", () => {
    const now = new Date("2026-11-23T02:30:00Z");
    expect(todayIn("America/Los_Angeles", now)).toBe("2026-11-22");
    expect(todayIn("UTC", now)).toBe("2026-11-23");
  });
});
