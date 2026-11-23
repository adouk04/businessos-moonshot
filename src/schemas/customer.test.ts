import { describe, expect, it } from "vitest";
import { customerSchema } from "./customer";
import { fieldErrors } from "./form";

describe("customerSchema", () => {
  it("requires only a name; blank email/phone become null", () => {
    expect(customerSchema.parse({ name: " Ana ", email: " ", phone: "", notes: "" })).toEqual({
      name: "Ana",
      email: null,
      phone: null,
      notes: "",
    });
  });

  it("normalizes email case and keeps phone formatting", () => {
    const r = customerSchema.parse({ name: "Ana", email: "Ana@Example.COM", phone: "(253) 555-0100", notes: "VIP" });
    expect(r.email).toBe("ana@example.com");
    expect(r.phone).toBe("(253) 555-0100");
  });

  it("accepts international and extension formats", () => {
    for (const phone of ["+44 20 7946 0958", "253.555.0100", "253-555-0100 ext 12"]) {
      expect(customerSchema.safeParse({ name: "A", email: "", phone, notes: "" }).success).toBe(true);
    }
  });

  it("gives field-level errors", () => {
    const r = customerSchema.safeParse({ name: "", email: "not-an-email", phone: "call me", notes: "" });
    expect(r.success).toBe(false);
    if (r.success) return;
    const e = fieldErrors(r.error);
    expect(e.name).toEqual(["Enter the customer's name."]);
    expect(e.email).toEqual(["Enter a valid email, or leave it blank."]);
    expect(e.phone?.[0]).toBe("Use digits, spaces, and + ( ) - only.");
  });

  it("rejects too-short phone numbers", () => {
    expect(customerSchema.safeParse({ name: "A", email: "", phone: "555", notes: "" }).success).toBe(false);
  });
});
