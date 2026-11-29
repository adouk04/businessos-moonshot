import { describe, expect, it } from "vitest";
import { addDays, daysInclusive, isCalendarDate, monthKey, startOfMonth, startOfYear } from "./calendar";

describe("calendar dates", () => {
  it("validates real dates only", () => {
    expect(isCalendarDate("2026-02-28")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true); // leap year
    for (const bad of ["2026-02-29", "2026-02-30", "2026-13-01", "26-1-1", "", null, 20261201]) {
      expect(isCalendarDate(bad)).toBe(false);
    }
  });

  it("adds days across month, year and DST boundaries", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08"); // US DST starts; no effect on dates
  });

  it("counts days inclusively", () => {
    expect(daysInclusive("2026-11-01", "2026-11-01")).toBe(1);
    expect(daysInclusive("2026-11-01", "2026-11-30")).toBe(30);
    expect(daysInclusive("2026-01-01", "2026-12-31")).toBe(365);
  });

  it("finds period starts and month keys", () => {
    expect(startOfMonth("2026-11-29")).toBe("2026-11-01");
    expect(startOfYear("2026-11-29")).toBe("2026-01-01");
    expect(monthKey("2026-11-29")).toBe("2026-11");
  });

  it("throws on invalid input instead of guessing", () => {
    expect(() => addDays("2026-02-30", 1)).toThrow(TypeError);
  });
});
