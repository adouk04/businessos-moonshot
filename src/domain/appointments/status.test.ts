import { describe, expect, it } from "vitest";
import {
  APPOINTMENT_STATUSES,
  isAppointmentStatus,
  nextStatuses,
  transitionAppointment,
  type AppointmentStatus,
} from "./status";

const now = new Date("2026-11-22T18:30:00Z");

// The full matrix from ARCHITECTURE.md §6, written out by hand so the test
// does not just mirror the implementation's table.
const expected: Record<AppointmentStatus, Record<AppointmentStatus, "noop" | "ok" | "reject">> = {
  scheduled: { scheduled: "noop", completed: "ok", cancelled: "ok", no_show: "ok" },
  completed: { scheduled: "reject", completed: "noop", cancelled: "reject", no_show: "reject" },
  cancelled: { scheduled: "ok", completed: "reject", cancelled: "noop", no_show: "reject" },
  no_show: { scheduled: "ok", completed: "ok", cancelled: "reject", no_show: "noop" },
};

describe("transitionAppointment", () => {
  for (const from of APPOINTMENT_STATUSES) {
    for (const to of APPOINTMENT_STATUSES) {
      const want = expected[from][to];
      it(`${from} → ${to}: ${want}`, () => {
        const r = transitionAppointment(from, to, now);
        if (want === "noop") expect(r).toEqual({ ok: true, changed: false });
        if (want === "reject") {
          expect(r.ok).toBe(false);
          if (!r.ok) expect(r.reason.length).toBeGreaterThan(0);
        }
        if (want === "ok") expect(r).toMatchObject({ ok: true, changed: true, status: to });
      });
    }
  }

  it("sets completedAt only when moving to completed", () => {
    expect(transitionAppointment("scheduled", "completed", now)).toEqual({
      ok: true,
      changed: true,
      status: "completed",
      completedAt: now,
    });
    expect(transitionAppointment("no_show", "completed", now)).toMatchObject({ completedAt: now });
    expect(transitionAppointment("scheduled", "cancelled", now)).toMatchObject({ completedAt: null });
    expect(transitionAppointment("no_show", "scheduled", now)).toMatchObject({ completedAt: null });
  });

  it("explains why a completed appointment is locked", () => {
    const r = transitionAppointment("completed", "scheduled", now);
    expect(r).toEqual({ ok: false, reason: "Completed appointments can't be changed." });
  });
});

describe("nextStatuses", () => {
  it("matches the transition table and never includes the current status", () => {
    for (const from of APPOINTMENT_STATUSES) {
      const allowed = APPOINTMENT_STATUSES.filter((to) => expected[from][to] === "ok");
      expect([...nextStatuses(from)].sort()).toEqual([...allowed].sort());
    }
  });
});

describe("isAppointmentStatus", () => {
  it("accepts only known statuses", () => {
    expect(isAppointmentStatus("no_show")).toBe(true);
    expect(isAppointmentStatus("done")).toBe(false);
    expect(isAppointmentStatus(undefined)).toBe(false);
  });
});
