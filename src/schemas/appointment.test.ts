import { describe, expect, it } from "vitest";
import { makeAppointmentSchema, statusChangeSchema } from "./appointment";
import { fieldErrors } from "./form";

const schema = makeAppointmentSchema("America/Los_Angeles");
const ids = { customerId: "11111111-1111-4111-8111-111111111111", serviceId: "22222222-2222-4222-8222-222222222222" };

describe("appointment schema", () => {
  it("converts the local start time using the business timezone", () => {
    const r = schema.parse({ ...ids, startsAt: "2026-12-01T10:00", notes: "" });
    expect(r.startsAt).toBe("2026-12-01T18:00:00.000Z");
  });

  it("gives field-level errors for blank selections", () => {
    const r = schema.safeParse({ customerId: "", serviceId: "", startsAt: "", notes: "" });
    expect(r.success).toBe(false);
    if (r.success) return;
    const e = fieldErrors(r.error);
    expect(e.customerId).toEqual(["Choose a customer."]);
    expect(e.serviceId).toEqual(["Choose a service."]);
    expect(e.startsAt).toEqual(["Choose a date and time."]);
  });

  it("rejects non-UUID ids and nonexistent local times", () => {
    expect(schema.safeParse({ ...ids, customerId: "1 or 1=1", startsAt: "2026-12-01T10:00", notes: "" }).success).toBe(
      false,
    );
    const gap = schema.safeParse({ ...ids, startsAt: "2026-03-08T02:30", notes: "" });
    expect(gap.success).toBe(false);
  });
});

describe("statusChangeSchema", () => {
  it("accepts only known statuses", () => {
    expect(statusChangeSchema.safeParse({ id: ids.customerId, status: "completed" }).success).toBe(true);
    expect(statusChangeSchema.safeParse({ id: ids.customerId, status: "paid" }).success).toBe(false);
  });
});
