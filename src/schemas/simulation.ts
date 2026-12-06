import { z } from "zod";
import { parseDollarsToCents } from "@/lib/money";
import { parsePercentToBp } from "@/lib/percent";

const MAX_CENTS = 100_000_000; // $1,000,000

const percentField = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(1, `Enter the ${label}.`)
    .transform((value, ctx) => {
      const bp = parsePercentToBp(value);
      if (bp === null) {
        ctx.addIssue({ code: "custom", message: `Enter the ${label} as a percent, like 10 or -5.` });
        return z.NEVER;
      }
      if (bp < min * 100 || bp > max * 100) {
        ctx.addIssue({ code: "custom", message: `The ${label} must be between ${min}% and ${max}%.` });
        return z.NEVER;
      }
      return bp;
    });

const moneyField = (label: string, { optional }: { optional: boolean }) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") {
        if (optional) return null;
        ctx.addIssue({ code: "custom", message: `Enter the ${label}.` });
        return z.NEVER;
      }
      const cents = parseDollarsToCents(value);
      if (cents === null || cents > MAX_CENTS) {
        ctx.addIssue({ code: "custom", message: `Enter a valid ${label}, like 45 or 45.50.` });
        return z.NEVER;
      }
      if (!optional && cents === 0) {
        ctx.addIssue({ code: "custom", message: `The ${label} must be more than $0.` });
        return z.NEVER;
      }
      return cents;
    });

/**
 * Simulator inputs from the URL (the form submits with GET, so results are
 * shareable and nothing is stored). Field names match the query keys.
 */
export const simulatorSchema = z.object({
  price: moneyField("current price", { optional: false }).pipe(z.number()),
  change: percentField("price change", -100, 1000),
  volume: z
    .string()
    .trim()
    .regex(/^\d+$/, "Enter a whole number of appointments, like 80.")
    .transform(Number)
    .refine((n) => n <= 100_000, "Enter at most 100,000 appointments."),
  pessimistic: percentField("pessimistic demand change", -100, 1000),
  baseline: percentField("expected demand change", -100, 1000),
  optimistic: percentField("optimistic demand change", -100, 1000),
  cost: moneyField("variable cost", { optional: true }),
}).superRefine((v, ctx) => {
  if (v.pessimistic > v.baseline) {
    ctx.addIssue({ code: "custom", path: ["pessimistic"], message: "The pessimistic case can't be better than the expected case." });
  }
  if (v.optimistic < v.baseline) {
    ctx.addIssue({ code: "custom", path: ["optimistic"], message: "The optimistic case can't be worse than the expected case." });
  }
});

export const SIMULATOR_KEYS = ["price", "change", "volume", "pessimistic", "baseline", "optimistic", "cost"] as const;
export type SimulatorInput = z.output<typeof simulatorSchema>;
