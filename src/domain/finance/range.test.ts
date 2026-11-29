import { describe, expect, it } from "vitest";
import { resolveRange } from "./range";

const today = "2026-11-29";

describe("resolveRange", () => {
  it("defaults to month to date", () => {
    expect(resolveRange({}, today)).toEqual({ range: { from: "2026-11-01", to: today }, preset: "month" });
    expect(resolveRange({ range: "bogus" }, today).preset).toBe("month");
  });

  it("supports the presets", () => {
    expect(resolveRange({ range: "30d" }, today).range).toEqual({ from: "2026-10-31", to: today });
    expect(resolveRange({ range: "year" }, today).range).toEqual({ from: "2026-01-01", to: today });
  });

  it("accepts a valid custom range", () => {
    expect(resolveRange({ from: "2026-10-01", to: "2026-10-31" }, today)).toEqual({
      range: { from: "2026-10-01", to: "2026-10-31" },
      preset: "custom",
    });
  });

  it("falls back to this month with a message for bad custom ranges", () => {
    for (const params of [
      { from: "2026-10-01" },
      { from: "2026-10-31", to: "2026-10-01" },
      { from: "2026-02-30", to: "2026-03-01" },
      { from: "2000-01-01", to: "2026-01-01" },
    ]) {
      const r = resolveRange(params, today);
      expect(r.preset).toBe("month");
      expect(r.error).toBeTruthy();
    }
  });
});
