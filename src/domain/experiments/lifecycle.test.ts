import { describe, expect, it } from "vitest";
import { allowedTransitions, isExperimentStatus, transition, type ExperimentState } from "./lifecycle";

const TODAY = "2026-12-13";
const base: ExperimentState = { status: "draft", startDate: null, endDate: null, actualOutcome: "" };

describe("experiment lifecycle", () => {
  it("allows only draft -> active/cancelled and active -> completed/cancelled", () => {
    expect(allowedTransitions("draft")).toEqual(["active", "cancelled"]);
    expect(allowedTransitions("active")).toEqual(["completed", "cancelled"]);
    expect(allowedTransitions("completed")).toEqual([]);
    expect(allowedTransitions("cancelled")).toEqual([]);
  });

  it("rejects skipping or reversing a status", () => {
    expect(transition({ ...base, actualOutcome: "x" }, "completed", TODAY)).toEqual({
      ok: false,
      message: "A draft experiment can't be marked completed.",
    });
    expect(transition({ ...base, status: "completed" }, "active", TODAY).ok).toBe(false);
    expect(transition({ ...base, status: "cancelled" }, "draft", TODAY).ok).toBe(false);
  });

  it("starting fills in today's date only when no start date is set", () => {
    expect(transition(base, "active", TODAY)).toEqual({ ok: true, patch: { status: "active", startDate: TODAY } });
    expect(transition({ ...base, startDate: "2026-12-01" }, "active", TODAY)).toEqual({
      ok: true,
      patch: { status: "active" },
    });
  });

  it("won't start today when that would put the start after the end date", () => {
    expect(transition({ ...base, endDate: "2026-12-12" }, "active", TODAY).ok).toBe(false);
    expect(transition({ ...base, endDate: TODAY }, "active", TODAY).ok).toBe(true);
  });

  it("completing requires an actual outcome", () => {
    const active = { ...base, status: "active" as const, startDate: "2026-12-01" };
    expect(transition({ ...active, actualOutcome: "   " }, "completed", TODAY)).toEqual({
      ok: false,
      message: "Enter the actual outcome before marking the experiment completed.",
    });
    expect(transition({ ...active, actualOutcome: "Bookings rose 10%" }, "completed", TODAY)).toEqual({
      ok: true,
      patch: { status: "completed", endDate: TODAY },
    });
    expect(
      transition({ ...active, actualOutcome: "Done", endDate: "2026-12-10" }, "completed", TODAY),
    ).toEqual({ ok: true, patch: { status: "completed" } });
  });

  it("won't end today when the start date is in the future", () => {
    const future = { ...base, status: "active" as const, startDate: "2026-12-20", actualOutcome: "x" };
    expect(transition(future, "completed", TODAY).ok).toBe(false);
  });

  it("cancelling needs nothing else", () => {
    expect(transition(base, "cancelled", TODAY)).toEqual({ ok: true, patch: { status: "cancelled" } });
    expect(transition({ ...base, status: "active" }, "cancelled", TODAY).ok).toBe(true);
  });

  it("recognizes valid statuses only", () => {
    expect(isExperimentStatus("active")).toBe(true);
    expect(isExperimentStatus("archived")).toBe(false);
    expect(isExperimentStatus(undefined)).toBe(false);
  });
});
