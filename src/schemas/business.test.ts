import { describe, expect, it } from "vitest";
import { allTimeZones, isValidTimeZone, timeZoneLabel } from "@/lib/timezones";
import { businessSettingsSchema } from "./business";

const valid = {
  name: "  Fade Factory ",
  industry: "barbershop",
  timezone: "America/Chicago",
  returnIntervalFallbackDays: "60",
  minVisitsForInterval: "4",
};

const errorsFor = (input: Record<string, string>) => {
  const r = businessSettingsSchema.safeParse(input);
  return r.success ? {} : r.error.flatten().fieldErrors;
};

describe("businessSettingsSchema", () => {
  it("trims the name and converts thresholds to numbers", () => {
    expect(businessSettingsSchema.parse(valid)).toEqual({
      name: "Fade Factory",
      industry: "barbershop",
      timezone: "America/Chicago",
      returnIntervalFallbackDays: 60,
      minVisitsForInterval: 4,
    });
  });

  it("accepts the database limits exactly", () => {
    expect(businessSettingsSchema.safeParse({ ...valid, returnIntervalFallbackDays: "1", minVisitsForInterval: "2" }).success).toBe(true);
    expect(businessSettingsSchema.safeParse({ ...valid, returnIntervalFallbackDays: "730", minVisitsForInterval: "50" }).success).toBe(true);
  });

  it("rejects values outside the database limits", () => {
    expect(errorsFor({ ...valid, returnIntervalFallbackDays: "0" }).returnIntervalFallbackDays?.[0]).toBe(
      "The default return window must be between 1 and 730.",
    );
    expect(errorsFor({ ...valid, returnIntervalFallbackDays: "731" }).returnIntervalFallbackDays).toBeDefined();
    expect(errorsFor({ ...valid, minVisitsForInterval: "1" }).minVisitsForInterval?.[0]).toBe(
      "The minimum visits must be between 2 and 50.",
    );
    expect(errorsFor({ ...valid, minVisitsForInterval: "3.5" }).minVisitsForInterval?.[0]).toBe(
      "Enter the minimum visits as a whole number.",
    );
  });

  it("rejects an empty name, unknown industry, and invalid timezones", () => {
    expect(errorsFor({ ...valid, name: "  " }).name?.[0]).toBe("Enter your business name.");
    expect(errorsFor({ ...valid, industry: "bakery" }).industry).toBeDefined();
    for (const tz of ["Mars/Olympus", "+05:00", "america/chicago", ""]) {
      expect(errorsFor({ ...valid, timezone: tz }).timezone?.[0]).toBe("Choose a timezone from the list.");
    }
  });
});

describe("timezones", () => {
  it("validates against the runtime's IANA list", () => {
    expect(isValidTimeZone("America/Los_Angeles")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
    expect(isValidTimeZone(42)).toBe(false);
    expect(allTimeZones()).toContain("Europe/London");
  });

  it("labels common zones and falls back to the IANA name", () => {
    expect(timeZoneLabel("America/Chicago")).toBe("Central Time (Chicago)");
    expect(timeZoneLabel("America/Argentina/Buenos_Aires")).toBe("America/Argentina/Buenos Aires");
  });
});
