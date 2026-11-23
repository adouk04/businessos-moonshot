/**
 * Appointment status rules (ARCHITECTURE.md §6). Pure: no I/O, no framework.
 *
 *   scheduled → completed | cancelled | no_show
 *   cancelled → scheduled            (reschedule / undo)
 *   no_show   → scheduled | completed (correction)
 *   completed → (final)
 *
 * Re-submitting the current status is an idempotent no-op, never an error.
 * Completing an appointment never records a sale; payment is explicit (PRD M4/M5).
 */

export const APPOINTMENT_STATUSES = ["scheduled", "completed", "cancelled", "no_show"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: "Scheduled",
  completed: "Completed",
  cancelled: "Cancelled",
  no_show: "No-show",
};

const ALLOWED: Record<AppointmentStatus, readonly AppointmentStatus[]> = {
  scheduled: ["completed", "cancelled", "no_show"],
  completed: [],
  cancelled: ["scheduled"],
  no_show: ["scheduled", "completed"],
};

export function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return typeof value === "string" && (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

/** Statuses the owner may move to from `from` (excluding `from` itself). */
export function nextStatuses(from: AppointmentStatus): readonly AppointmentStatus[] {
  return ALLOWED[from];
}

export type TransitionResult =
  | { ok: true; changed: false }
  | { ok: true; changed: true; status: AppointmentStatus; completedAt: Date | null }
  | { ok: false; reason: string };

/**
 * Decide a status change. On success with `changed: true`, the caller writes
 * `status` and `completedAt` together, which keeps the invariant
 * "completed_at is set if and only if status is completed".
 */
export function transitionAppointment(
  from: AppointmentStatus,
  to: AppointmentStatus,
  now: Date,
): TransitionResult {
  if (from === to) return { ok: true, changed: false };
  if (!ALLOWED[from].includes(to)) {
    return {
      ok: false,
      reason:
        from === "completed"
          ? "Completed appointments can't be changed."
          : `A ${STATUS_LABELS[from].toLowerCase()} appointment can't be marked ${STATUS_LABELS[to].toLowerCase()}.`,
    };
  }
  return { ok: true, changed: true, status: to, completedAt: to === "completed" ? now : null };
}
