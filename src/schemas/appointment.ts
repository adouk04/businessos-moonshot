import { z } from "zod";
import { APPOINTMENT_STATUSES } from "@/domain/appointments/status";
import { zonedLocalToUtc } from "@/lib/dates";
import { idSchema, optionalText } from "./common";

/**
 * Booking form. `startsAt` arrives as datetime-local text ("2026-12-01T10:00")
 * and is interpreted in the BUSINESS timezone, not the browser's or server's.
 * Price is deliberately absent: the server snapshots it from the service.
 */
export function makeAppointmentSchema(timeZone: string) {
  return z.object({
    customerId: idSchema.or(z.literal("")).refine((v) => v !== "", "Choose a customer."),
    serviceId: idSchema.or(z.literal("")).refine((v) => v !== "", "Choose a service."),
    startsAt: z
      .string()
      .trim()
      .min(1, "Choose a date and time.")
      .transform((local, ctx) => {
        const iso = zonedLocalToUtc(local, timeZone);
        if (!iso) {
          ctx.addIssue({
            code: "custom",
            message: "That time isn't valid in your timezone (it may fall in a daylight-saving change).",
          });
          return z.NEVER;
        }
        return iso;
      }),
    notes: optionalText(1000, "Notes"),
  });
}

export type AppointmentInput = z.infer<ReturnType<typeof makeAppointmentSchema>>;

export const statusChangeSchema = z.object({
  id: idSchema,
  status: z.enum(APPOINTMENT_STATUSES),
});
