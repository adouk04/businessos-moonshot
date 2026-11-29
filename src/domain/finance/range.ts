/**
 * Report date ranges from URL params. Pure: `today` is passed in (already
 * computed in the business timezone by the caller).
 */
import { addDays, daysInclusive, isCalendarDate, startOfMonth, startOfYear } from "@/lib/calendar";
import type { DateRange } from "./metrics";

export const RANGE_PRESETS = [
  { value: "month", label: "This month" },
  { value: "30d", label: "Last 30 days" },
  { value: "year", label: "This year" },
] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number]["value"] | "custom";

/** Longest custom range accepted (about 10 years). */
export const MAX_RANGE_DAYS = 3660;

export type ResolvedRange = { range: DateRange; preset: RangePreset; error?: string };

export function resolveRange(
  params: { range?: string; from?: string; to?: string },
  today: string,
): ResolvedRange {
  if (params.from || params.to) {
    const { from, to } = params;
    if (!isCalendarDate(from) || !isCalendarDate(to)) {
      return { ...preset("month", today), error: "Enter both dates to use a custom range." };
    }
    if (from > to) return { ...preset("month", today), error: "The start date must be on or before the end date." };
    if (daysInclusive(from, to) > MAX_RANGE_DAYS) {
      return { ...preset("month", today), error: "Choose a range of 10 years or less." };
    }
    return { range: { from, to }, preset: "custom" };
  }
  const p = RANGE_PRESETS.some((r) => r.value === params.range) ? (params.range as RangePreset) : "month";
  return preset(p, today);
}

function preset(p: RangePreset, today: string): ResolvedRange {
  switch (p) {
    case "30d":
      return { range: { from: addDays(today, -29), to: today }, preset: p };
    case "year":
      return { range: { from: startOfYear(today), to: today }, preset: p };
    default:
      return { range: { from: startOfMonth(today), to: today }, preset: "month" };
  }
}
