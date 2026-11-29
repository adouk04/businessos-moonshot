import { z } from "zod";
import { isCalendarDate } from "@/lib/calendar";
import { dollarsField, idSchema, optionalText } from "./common";

export const MAX_TRANSACTION_CENTS = 1_000_000_00; // $1,000,000

export const EXPENSE_CATEGORIES = [
  { value: "rent", label: "Rent" },
  { value: "supplies", label: "Supplies" },
  { value: "utilities", label: "Utilities" },
  { value: "wages", label: "Wages" },
  { value: "marketing", label: "Marketing" },
  { value: "equipment", label: "Equipment" },
  { value: "software", label: "Software" },
  { value: "insurance", label: "Insurance" },
  { value: "other", label: "Other" },
] as const;
const categoryValues = EXPENSE_CATEGORIES.map((c) => c.value) as [string, ...string[]];

export const categoryLabel = (value: string | null) =>
  EXPENSE_CATEGORIES.find((c) => c.value === value)?.label ?? "Uncategorized";

const amountCents = dollarsField("amount")
  .refine((c) => c > 0, "The amount must be more than $0.")
  .refine((c) => c <= MAX_TRANSACTION_CENTS, "The amount must be at most $1,000,000.");

const occurredOn = z
  .string()
  .trim()
  .min(1, "Choose a date.")
  .refine(isCalendarDate, "Enter a valid date.");

/** "" (nothing selected) → null; otherwise must be a UUID. */
const optionalId = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || idSchema.safeParse(v).success, "Choose from the list.");

export const saleSchema = z.object({
  amountCents,
  occurredOn,
  description: optionalText(300, "Description"),
  appointmentId: optionalId,
  customerId: optionalId,
  // Checkbox: present ("on") only when ticked.
  confirmIncomplete: z.string().transform((v) => v === "on"),
});
export type SaleInput = z.infer<typeof saleSchema>;

export const expenseSchema = z.object({
  amountCents,
  occurredOn,
  category: z.enum(categoryValues, "Choose a category."),
  description: optionalText(300, "Description"),
});
export type ExpenseInput = z.infer<typeof expenseSchema>;
