import { describe, expect, it } from "vitest";
import {
  formatCalendarDate,
  formatChartKey,
  formatDateTime,
  startOfDayUtc,
  todayIn,
  utcToZonedLocal,
  zonedLocalToUtc,
} from "./dates";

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

describe("zonedLocalToUtc / utcToZonedLocal", () => {
  const LA = "America/Los_Angeles";

  it("converts wall-clock time in the business timezone to UTC", () => {
    expect(zonedLocalToUtc("2026-12-01T10:00", LA)).toBe("2026-12-01T18:00:00.000Z"); // PST, UTC-8
    expect(zonedLocalToUtc("2026-07-01T10:00", LA)).toBe("2026-07-01T17:00:00.000Z"); // PDT, UTC-7
    expect(zonedLocalToUtc("2026-12-01T10:00", "UTC")).toBe("2026-12-01T10:00:00.000Z");
  });

  it("handles the DST boundaries", () => {
    // 2026-03-08 02:30 does not exist in Los Angeles (clocks jump 2:00 -> 3:00).
    expect(zonedLocalToUtc("2026-03-08T02:30", LA)).toBeNull();
    expect(zonedLocalToUtc("2026-03-08T03:30", LA)).toBe("2026-03-08T10:30:00.000Z");
    // 2026-11-01 01:30 happens twice; the earlier (PDT) instant is used.
    expect(zonedLocalToUtc("2026-11-01T01:30", LA)).toBe("2026-11-01T08:30:00.000Z");
  });

  it("rejects malformed or impossible input", () => {
    for (const bad of ["", "2026-12-01", "2026-12-01 10:00", "2026-02-30T10:00", "2026-13-01T10:00", "2026-12-01T24:00", "2026-12-01T10:60"]) {
      expect(zonedLocalToUtc(bad, LA)).toBeNull();
    }
  });

  it("round-trips", () => {
    for (const local of ["2026-12-01T10:00", "2026-07-04T23:45", "2026-03-08T03:00", "2026-11-01T01:30"]) {
      expect(utcToZonedLocal(zonedLocalToUtc(local, LA)!, LA)).toBe(local);
    }
  });
});

describe("startOfDayUtc", () => {
  it("is local midnight in the business timezone", () => {
    expect(startOfDayUtc("2026-12-01", "America/Los_Angeles")).toBe("2026-12-01T08:00:00.000Z");
    expect(startOfDayUtc("2026-07-01", "America/Los_Angeles")).toBe("2026-07-01T07:00:00.000Z");
  });

  it("uses the first valid time when midnight is skipped by DST", () => {
    // Santiago, Chile springs forward at 00:00 -> 01:00 (2026-09-06).
    expect(startOfDayUtc("2026-09-06", "America/Santiago")).toBe("2026-09-06T04:00:00.000Z");
  });
});

describe("formatChartKey", () => {
  it("formats day and month keys", () => {
    expect(formatChartKey("2026-11-03")).toBe("Nov 3");
    expect(formatChartKey("2026-11")).toBe("Nov 2026");
  });
});
