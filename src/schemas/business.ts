import { z } from "zod";
import { isValidTimeZone } from "@/lib/timezones";

export const INDUSTRIES = [
  { value: "barbershop", label: "Barbershop" },
  { value: "salon", label: "Hair salon" },
  { value: "auto_detailing", label: "Auto detailing" },
  { value: "cleaning", label: "Residential cleaning" },
  { value: "other", label: "Other service business" },
] as const;

const industryValues = INDUSTRIES.map((i) => i.value) as [string, ...string[]];

export const createBusinessSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your business name.")
    .max(120, "Business name must be at most 120 characters."),
  industry: z.enum(industryValues, "Choose an industry."),
});

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;

const wholeNumber = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/, `Enter ${label} as a whole number.`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `${label[0].toUpperCase()}${label.slice(1)} must be between ${min} and ${max}.`);

/**
 * Settings form. Field names match the keys; limits match the database checks
 * in 0001 (fallback 1-730 days, minimum visits 2-50).
 */
export const businessSettingsSchema = z.object({
  name: createBusinessSchema.shape.name,
  industry: createBusinessSchema.shape.industry,
  timezone: z.string().refine(isValidTimeZone, "Choose a timezone from the list."),
  returnIntervalFallbackDays: wholeNumber("the default return window", 1, 730),
  minVisitsForInterval: wholeNumber("the minimum visits", 2, 50),
});

export type BusinessSettingsInput = z.infer<typeof businessSettingsSchema>;
