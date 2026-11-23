/**
 * Date display helpers. Timestamps (timestamptz) are shown in the business's
 * timezone; calendar dates (Postgres `date`, "YYYY-MM-DD") are shown as-is,
 * never passed through `new Date()` (which would shift them by the UTC offset).
 */

/** "Sat, Nov 22, 2026, 10:30 AM" in the given IANA timezone. */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "Nov 22, 2026" for a Postgres date string. */
export function formatCalendarDate(date: string): string {
  const m = DATE_ONLY.exec(date);
  if (!m) throw new TypeError(`Expected YYYY-MM-DD, got ${date}`);
  // Noon UTC formatted in UTC: no offset can roll it into another day.
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(d);
}

/** Today's calendar date ("YYYY-MM-DD") in the given timezone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
