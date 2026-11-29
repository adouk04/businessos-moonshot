/**
 * Calendar-date ("YYYY-MM-DD") arithmetic with no timezone involved.
 * Dates are handled as UTC midnights internally, which have no DST, so adding
 * a day is always exactly one calendar day. ISO date strings also sort
 * correctly as plain strings, so comparisons use `<` / `>`.
 */

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function toUtcMs(date: string): number | null {
  const m = DATE_ONLY.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const check = new Date(ms);
  return check.getUTCFullYear() === y && check.getUTCMonth() === mo - 1 && check.getUTCDate() === d ? ms : null;
}

const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** True for a real calendar date in YYYY-MM-DD form (rejects Feb 30). */
export function isCalendarDate(value: unknown): value is string {
  return typeof value === "string" && toUtcMs(value) !== null;
}

function must(date: string): number {
  const ms = toUtcMs(date);
  if (ms === null) throw new TypeError(`Expected YYYY-MM-DD, got ${date}`);
  return ms;
}

export function addDays(date: string, days: number): string {
  return fromUtcMs(must(date) + days * DAY_MS);
}

/** Number of days from `from` to `to`, counting both ends (same day = 1). */
export function daysInclusive(from: string, to: string): number {
  return Math.round((must(to) - must(from)) / DAY_MS) + 1;
}

export function startOfMonth(date: string): string {
  must(date);
  return `${date.slice(0, 7)}-01`;
}

export function startOfYear(date: string): string {
  must(date);
  return `${date.slice(0, 4)}-01-01`;
}

/** "2026-11" for a date (used to bucket by month). */
export function monthKey(date: string): string {
  must(date);
  return date.slice(0, 7);
}
