import { describe, expect, it } from "vitest";
import { fieldErrors } from "./form";
import { serviceSchema } from "./service";

const valid = { name: " Fade ", priceCents: "$45.50", durationMinutes: "30" };

describe("serviceSchema", () => {
  it("parses dollars to integer cents and trims the name", () => {
    expect(serviceSchema.parse(valid)).toEqual({ name: "Fade", priceCents: 4550, durationMinutes: 30 });
  });

  it("allows free services", () => {
    expect(serviceSchema.parse({ ...valid, priceCents: "0" }).priceCents).toBe(0);
  });

  it("gives field-level messages for blank input", () => {
    const r = serviceSchema.safeParse({ name: "  ", priceCents: "", durationMinutes: "" });
    expect(r.success).toBe(false);
    if (r.success) return;
    const errors = fieldErrors(r.error);
    expect(errors.name).toEqual(["Enter a service name."]);
    expect(errors.priceCents).toEqual(["Enter a price."]);
    expect(errors.durationMinutes).toEqual(["Enter a duration in minutes."]);
  });

  it("rejects bad prices and durations", () => {
    for (const priceCents of ["abc", "-5", "1.999", "100000.01"]) {
      expect(serviceSchema.safeParse({ ...valid, priceCents }).success).toBe(false);
    }
    for (const durationMinutes of ["0", "1441", "12.5", "ten"]) {
      expect(serviceSchema.safeParse({ ...valid, durationMinutes }).success).toBe(false);
    }
  });
});
