import { describe, expect, it } from "vitest";
import { fieldErrors } from "./form";
import { expenseSchema, saleSchema } from "./transaction";

const APPT = "33333333-3333-4333-8333-333333333333";

describe("saleSchema", () => {
  it("parses cents, optional links and the confirmation checkbox", () => {
    expect(
      saleSchema.parse({
        amountCents: "$30.00",
        occurredOn: "2026-11-29",
        description: " cash ",
        appointmentId: APPT,
        customerId: "",
        confirmIncomplete: "on",
      }),
    ).toEqual({
      amountCents: 3000,
      occurredOn: "2026-11-29",
      description: "cash",
      appointmentId: APPT,
      customerId: null,
      confirmIncomplete: true,
    });
  });

  it("rejects zero, negative and huge amounts, bad dates, and non-UUID links", () => {
    const base = { occurredOn: "2026-11-29", description: "", appointmentId: "", customerId: "", confirmIncomplete: "" };
    for (const amountCents of ["0", "-5", "1000000.01", "abc"]) {
      expect(saleSchema.safeParse({ ...base, amountCents }).success).toBe(false);
    }
    const r = saleSchema.safeParse({ ...base, amountCents: "10", occurredOn: "2026-02-30", customerId: "x" });
    expect(r.success).toBe(false);
    if (r.success) return;
    const e = fieldErrors(r.error);
    expect(e.occurredOn).toEqual(["Enter a valid date."]);
    expect(e.customerId).toEqual(["Choose from the list."]);
  });

  it("treats a missing checkbox as not confirmed", () => {
    const r = saleSchema.parse({
      amountCents: "10",
      occurredOn: "2026-11-29",
      description: "",
      appointmentId: "",
      customerId: "",
      confirmIncomplete: "",
    });
    expect(r.confirmIncomplete).toBe(false);
  });
});

describe("expenseSchema", () => {
  it("requires a known category", () => {
    const ok = expenseSchema.safeParse({ amountCents: "120", occurredOn: "2026-11-01", category: "rent", description: "" });
    expect(ok.success && ok.data.amountCents).toBe(12000);
    const bad = expenseSchema.safeParse({ amountCents: "120", occurredOn: "2026-11-01", category: "", description: "" });
    expect(bad.success).toBe(false);
    if (bad.success) return;
    expect(fieldErrors(bad.error).category).toEqual(["Choose a category."]);
  });
});
