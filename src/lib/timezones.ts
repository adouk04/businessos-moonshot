/**
 * Business timezone options. The common US zones are listed first; every IANA
 * zone the runtime knows is also accepted. Validation is a set lookup, never
 * `new Intl.DateTimeFormat(tz)`, which also accepts offsets like "+05:00".
 */

export const COMMON_TIMEZONES = [
  { value: "America/Los_Angeles", label: "Pacific Time (Los Angeles)" },
  { value: "America/Denver", label: "Mountain Time (Denver)" },
  { value: "America/Phoenix", label: "Arizona (Phoenix, no daylight saving)" },
  { value: "America/Chicago", label: "Central Time (Chicago)" },
  { value: "America/New_York", label: "Eastern Time (New York)" },
  { value: "America/Anchorage", label: "Alaska (Anchorage)" },
  { value: "Pacific/Honolulu", label: "Hawaii (Honolulu)" },
] as const;

let all: Set<string> | null = null;

/** Every IANA timezone name supported by this runtime, plus "UTC". */
export function allTimeZones(): string[] {
  return [...zoneSet()].sort();
}

function zoneSet(): Set<string> {
  all ??= new Set([...Intl.supportedValuesOf("timeZone"), "UTC"]);
  return all;
}

export function isValidTimeZone(value: unknown): value is string {
  return typeof value === "string" && zoneSet().has(value);
}

/** Human label for a zone: the friendly name for common ones, else the IANA name. */
export function timeZoneLabel(value: string): string {
  return COMMON_TIMEZONES.find((z) => z.value === value)?.label ?? value.replace(/_/g, " ");
}
