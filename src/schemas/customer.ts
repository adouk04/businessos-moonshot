import { z } from "zod";
import { optionalText } from "./common";

// Email and phone are optional (PRD M2): blank becomes null.
const optionalEmail = z
  .string()
  .trim()
  .max(254, "Email must be at most 254 characters.")
  .transform((v) => (v === "" ? null : v.toLowerCase()))
  .refine((v) => v === null || z.email().safeParse(v).success, "Enter a valid email, or leave it blank.");

const optionalPhone = z
  .string()
  .trim()
  .max(40, "Phone must be at most 40 characters.")
  .refine((v) => v === "" || /^[0-9+().\-\s]*(?:(?:ext|x)\.?\s*\d+)?$/i.test(v), "Use digits, spaces, and + ( ) - only.")
  .refine((v) => v === "" || (v.match(/\d/g)?.length ?? 0) >= 7, "Enter a full phone number, or leave it blank.")
  .transform((v) => (v === "" ? null : v));

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Enter the customer's name.").max(160, "Name must be at most 160 characters."),
  email: optionalEmail,
  phone: optionalPhone,
  notes: optionalText(2000, "Notes"),
});

export type CustomerInput = z.infer<typeof customerSchema>;
