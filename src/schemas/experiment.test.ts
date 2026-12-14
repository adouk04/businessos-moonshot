import { describe, expect, it } from "vitest";
import { decisionSchema, experimentSchema } from "./experiment";

const exp = {
  name: " Weekday discount ",
  hypothesis: "A Tuesday discount fills slow afternoons",
  startDate: "2026-12-01",
  endDate: "2026-12-31",
  targetMetric: "Tuesday bookings",
  baselineValue: "8 per week",
  proposedAction: "10% off Tuesday 1-5pm",
  expectedOutcome: "12 per week",
  actualOutcome: "",
  notes: "",
};

const errorsFor = (schema: typeof experimentSchema | typeof decisionSchema, input: Record<string, string>) => {
  const r = schema.safeParse(input);
  return r.success ? {} : (r.error.flatten().fieldErrors as Record<string, string[] | undefined>);
};

describe("experimentSchema", () => {
  it("trims text and keeps dates", () => {
    const r = experimentSchema.parse(exp);
    expect(r.name).toBe("Weekday discount");
    expect(r.startDate).toBe("2026-12-01");
    expect(r.actualOutcome).toBe("");
  });

  it("treats blank dates as not set", () => {
    const r = experimentSchema.parse({ ...exp, startDate: "", endDate: " " });
    expect(r.startDate).toBeNull();
    expect(r.endDate).toBeNull();
  });

  it("requires a name and real dates", () => {
    expect(errorsFor(experimentSchema, { ...exp, name: "  " }).name?.[0]).toBe("Give the experiment a name.");
    expect(errorsFor(experimentSchema, { ...exp, startDate: "2026-02-30" }).startDate?.[0]).toBe("Enter a valid date.");
  });

  it("rejects an end date before the start date (matches the DB check)", () => {
    expect(errorsFor(experimentSchema, { ...exp, endDate: "2026-11-30" }).endDate?.[0]).toBe(
      "The end date can't be before the start date.",
    );
    expect(experimentSchema.safeParse({ ...exp, endDate: "2026-12-01" }).success).toBe(true);
  });

  it("caps long text", () => {
    expect(errorsFor(experimentSchema, { ...exp, notes: "x".repeat(2001) }).notes?.[0]).toBe(
      "Notes must be at most 2000 characters.",
    );
  });
});

describe("decisionSchema", () => {
  const d = {
    decision: "Raise haircut price to $40",
    decidedOn: "2026-12-10",
    reason: "",
    expectedResult: "",
    observedResult: "",
    experimentId: "",
  };

  it("accepts a decision with no linked experiment", () => {
    expect(decisionSchema.parse(d).experimentId).toBeNull();
  });

  it("requires a decision, a date, and a valid experiment id when one is given", () => {
    expect(errorsFor(decisionSchema, { ...d, decision: "" }).decision?.[0]).toBe("Describe the decision.");
    expect(errorsFor(decisionSchema, { ...d, decidedOn: "" }).decidedOn?.[0]).toBe("Choose the date you decided.");
    expect(errorsFor(decisionSchema, { ...d, experimentId: "not-a-uuid" }).experimentId?.[0]).toBe(
      "Choose an experiment from the list.",
    );
    expect(
      decisionSchema.parse({ ...d, experimentId: "6f1c1c1e-1c1c-4c1c-8c1c-1c1c1c1c1c1c" }).experimentId,
    ).toBe("6f1c1c1e-1c1c-4c1c-8c1c-1c1c1c1c1c1c");
  });

  it("caps the decision at the DB limit of 300 characters", () => {
    expect(decisionSchema.safeParse({ ...d, decision: "x".repeat(300) }).success).toBe(true);
    expect(decisionSchema.safeParse({ ...d, decision: "x".repeat(301) }).success).toBe(false);
  });
});
