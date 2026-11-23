import { z } from "zod";
import { blankToUndefined, dollarsField } from "./common";

export const MAX_PRICE_CENTS = 100_000_00; // $100,000

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Enter a service name.").max(160, "Name must be at most 160 characters."),
  priceCents: dollarsField("price").refine((c) => c <= MAX_PRICE_CENTS, "Price must be at most $100,000."),
  durationMinutes: z.preprocess(
    blankToUndefined,
    z.coerce
      .number("Enter a duration in minutes.")
      .int("Use whole minutes.")
      .min(1, "Duration must be at least 1 minute.")
      .max(1440, "Duration must be at most 24 hours (1440 minutes)."),
  ),
});

export type ServiceInput = z.infer<typeof serviceSchema>;
