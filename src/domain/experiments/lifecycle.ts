/**
 * Growth experiment lifecycle (PRD M9). Pure rules, no framework imports.
 *
 * Draft -> Active -> Completed, and Draft/Active -> Cancelled. Completed and
 * Cancelled are final: a finished experiment's record should not change status
 * after the fact (its text can still be edited, e.g. to add notes).
 */

export const EXPERIMENT_STATUSES = ["draft", "active", "completed", "cancelled"] as const;
export type ExperimentStatus = (typeof EXPERIMENT_STATUSES)[number];

export const STATUS_LABELS: Record<ExperimentStatus, string> = {
  draft: "Draft",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

const NEXT: Record<ExperimentStatus, readonly ExperimentStatus[]> = {
  draft: ["active", "cancelled"],
  active: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function allowedTransitions(from: ExperimentStatus): readonly ExperimentStatus[] {
  return NEXT[from];
}

export function isExperimentStatus(value: unknown): value is ExperimentStatus {
  return typeof value === "string" && (EXPERIMENT_STATUSES as readonly string[]).includes(value);
}

export type ExperimentState = {
  status: ExperimentStatus;
  startDate: string | null;
  endDate: string | null;
  actualOutcome: string;
};

export type TransitionResult =
  | { ok: true; patch: { status: ExperimentStatus; startDate?: string; endDate?: string } }
  | { ok: false; message: string };

/**
 * Validates a status change and fills in missing dates:
 * starting an experiment with no start date starts it today; completing one
 * with no end date ends it today. Completing requires an actual outcome, so
 * every completed experiment can be compared with what was expected.
 * `today` is the business-timezone calendar date (YYYY-MM-DD).
 */
export function transition(exp: ExperimentState, to: ExperimentStatus, today: string): TransitionResult {
  if (!NEXT[exp.status].includes(to)) {
    return { ok: false, message: `A ${STATUS_LABELS[exp.status].toLowerCase()} experiment can't be marked ${STATUS_LABELS[to].toLowerCase()}.` };
  }

  if (to === "active") {
    if (exp.startDate) return { ok: true, patch: { status: to } };
    if (exp.endDate && exp.endDate < today) {
      return { ok: false, message: "The end date is before today. Set a start date first." };
    }
    return { ok: true, patch: { status: to, startDate: today } };
  }

  if (to === "completed") {
    if (exp.actualOutcome.trim() === "") {
      return { ok: false, message: "Enter the actual outcome before marking the experiment completed." };
    }
    if (exp.endDate) return { ok: true, patch: { status: to } };
    if (exp.startDate && exp.startDate > today) {
      return { ok: false, message: "The start date is in the future. Set an end date first." };
    }
    return { ok: true, patch: { status: to, endDate: today } };
  }

  return { ok: true, patch: { status: to } };
}
