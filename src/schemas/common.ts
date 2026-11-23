import { z } from "zod";
import { parseDollarsToCents } from "@/lib/money";

/** Row IDs that arrive from the client (bound args, hidden inputs, URLs). */
export const idSchema = z.uuid();

/** Dollar text from a form ("45", "$1,200.50") → integer cents. Never floats. */
export const dollarsField = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Enter a ${label}.`)
    .transform((value, ctx) => {
      const cents = parseDollarsToCents(value);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: `Enter a valid ${label}, like 45 or 45.50.` });
        return z.NEVER;
      }
      return cents;
    });

/** Optional free text: trims, caps length, and stores "" when blank. */
export const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters.`).default("");

/** Treat blank form fields as missing so "required" messages fire instead of coercion errors. */
export const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
