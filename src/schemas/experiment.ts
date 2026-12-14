import { z } from "zod";
import { isCalendarDate } from "@/lib/calendar";
import { idSchema, optionalText } from "./common";

/** "" → null; otherwise a real YYYY-MM-DD date. */
const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || isCalendarDate(v), "Enter a valid date.");

export const experimentSchema = z
  .object({
    name: z.string().trim().min(1, "Give the experiment a name.").max(160, "Name must be at most 160 characters."),
    hypothesis: optionalText(1000, "Hypothesis"),
    startDate: optionalDate,
    endDate: optionalDate,
    targetMetric: optionalText(160, "Target metric"),
    baselineValue: optionalText(160, "Baseline"),
    proposedAction: optionalText(1000, "Proposed action"),
    expectedOutcome: optionalText(1000, "Expected outcome"),
    actualOutcome: optionalText(1000, "Actual outcome"),
    notes: optionalText(2000, "Notes"),
  })
  .superRefine((v, ctx) => {
    if (v.startDate && v.endDate && v.endDate < v.startDate) {
      ctx.addIssue({ code: "custom", path: ["endDate"], message: "The end date can't be before the start date." });
    }
  });
export type ExperimentInput = z.infer<typeof experimentSchema>;

export const EXPERIMENT_FIELDS = [
  "name",
  "hypothesis",
  "startDate",
  "endDate",
  "targetMetric",
  "baselineValue",
  "proposedAction",
  "expectedOutcome",
  "actualOutcome",
  "notes",
] as const;

/** "" (no experiment) → null; otherwise must be a UUID. */
const optionalId = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || idSchema.safeParse(v).success, "Choose an experiment from the list.");

export const decisionSchema = z.object({
  decision: z
    .string()
    .trim()
    .min(1, "Describe the decision.")
    .max(300, "The decision must be at most 300 characters."),
  decidedOn: z.string().trim().min(1, "Choose the date you decided.").refine(isCalendarDate, "Enter a valid date."),
  reason: optionalText(1000, "Reason"),
  expectedResult: optionalText(1000, "Expected result"),
  observedResult: optionalText(1000, "Observed result"),
  experimentId: optionalId,
});
export type DecisionInput = z.infer<typeof decisionSchema>;

export const DECISION_FIELDS = [
  "decision",
  "decidedOn",
  "reason",
  "expectedResult",
  "observedResult",
  "experimentId",
] as const;
