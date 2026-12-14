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

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Wall-clock parts of an instant in a timezone. */
function zonedParts(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(ms));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), mo: get("month"), d: get("day"), h: get("hour"), mi: get("minute") };
}

/**
 * Instant (UTC ISO string) → "YYYY-MM-DDTHH:mm" wall-clock time in a timezone,
 * the format of <input type="datetime-local">.
 */
export function utcToZonedLocal(iso: string, timeZone: string): string {
  const p = zonedParts(new Date(iso).getTime(), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

/**
 * "YYYY-MM-DDTHH:mm" wall-clock time in a timezone → UTC ISO string.
 * Returns null for malformed input and for local times that don't exist
 * (the hour skipped when DST starts). For the repeated hour when DST ends,
 * the earlier instant is used.
 */
export function zonedLocalToUtc(local: string, timeZone: string): string | null {
  const m = LOCAL_DATETIME.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  // Date.UTC silently rolls over (Feb 30 → Mar 2, month 13 → January), so
  // require every component to survive the round trip.
  const check = new Date(asUtc);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h ||
    check.getUTCMinutes() !== mi
  ) {
    return null;
  }

  // offset(t) = wall-clock(t) - t. Try the offsets in effect around this
  // moment and keep candidates whose wall-clock time matches the input.
  const offsetAt = (t: number) => {
    const p = zonedParts(t, timeZone);
    return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi) - t;
  };
  const day = 24 * 60 * 60 * 1000;
  const offsets = new Set([offsetAt(asUtc - day), offsetAt(asUtc), offsetAt(asUtc + day)]);
  const matches = [...offsets]
    .map((off) => asUtc - off)
    .filter((t) => offsetAt(t) === asUtc - t)
    .sort((a, b) => a - b);
  return matches.length > 0 ? new Date(matches[0]).toISOString() : null;
}

/**
 * The instant a calendar day starts in a timezone, as a UTC ISO string. In
 * zones where DST begins at midnight that minute doesn't exist, so the day
 * starts at the first valid time (tried hour by hour).
 */
export function startOfDayUtc(date: string, timeZone: string): string {
  for (let h = 0; h < 4; h++) {
    const iso = zonedLocalToUtc(`${date}T${String(h).padStart(2, "0")}:00`, timeZone);
    if (iso) return iso;
  }
  throw new RangeError(`No valid start of day for ${date} in ${timeZone}`);
}

/** Short chart labels: "2026-11-03" -> "Nov 3"; "2026-11" -> "Nov 2026". */
export function formatChartKey(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d ?? 1, 12));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    ...(d ? { day: "numeric" } : { year: "numeric" }),
  }).format(date);
}

/** "Dec 1, 2026 – Dec 31, 2026", "From Dec 1, 2026", or "No dates set" for optional calendar dates. */
export function formatDateRange(start: string | null, end: string | null): string {
  if (start && end) return `${formatCalendarDate(start)} – ${formatCalendarDate(end)}`;
  if (start) return `From ${formatCalendarDate(start)}`;
  if (end) return `Until ${formatCalendarDate(end)}`;
  return "No dates set";
}
