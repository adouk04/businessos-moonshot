import { describe, expect, it } from "vitest";
import { toSearchTerm } from "./search";

describe("toSearchTerm", () => {
  it("keeps ordinary names, phones and emails searchable", () => {
    expect(toSearchTerm("  Maria  Lopez ")).toBe("Maria Lopez");
    expect(toSearchTerm("253-555-0100")).toBe("253-555-0100");
    expect(toSearchTerm("+1 253 555")).toBe("+1 253 555");
    expect(toSearchTerm("o'brien")).toBe("o'brien");
    expect(toSearchTerm("maria@example.com")).toBe("maria@example.com");
  });

  it("removes PostgREST filter syntax and wildcards", () => {
    expect(toSearchTerm("a,name.eq.x")).toBe("a name.eq.x");
    expect(toSearchTerm("x)or(id.neq.0")).toBe("x or id.neq.0");
    expect(toSearchTerm("100%_*\\")).toBe("100");
    expect(toSearchTerm('"quoted"')).toBe("quoted");
  });

  it("returns null when nothing is left", () => {
    expect(toSearchTerm("")).toBeNull();
    expect(toSearchTerm(null)).toBeNull();
    expect(toSearchTerm("  ,,() ")).toBeNull();
  });

  it("caps the length", () => {
    expect(toSearchTerm("a".repeat(500))?.length).toBe(80);
  });
});
