import { describe, expect, it } from "vitest";
import { formatBp, parsePercentToBp } from "./percent";

describe("parsePercentToBp", () => {
  it.each([
    ["10", 1000],
    ["-5", -500],
    ["+2.5", 250],
    ["12.25%", 1225],
    [" 0 ", 0],
    ["-100", -10000],
  ])("%j -> %i bp", (input, bp) => {
    expect(parsePercentToBp(input)).toBe(bp);
  });

  it.each(["", "abc", "1.234", "--5", "5-", "1e3", "10%%", "."])("rejects %j", (input) => {
    expect(parsePercentToBp(input)).toBeNull();
  });
});

describe("formatBp", () => {
  it("formats signed percents without trailing zeros", () => {
    expect(formatBp(-1428)).toBe("-14.28%");
    expect(formatBp(500)).toBe("+5%");
    expect(formatBp(250)).toBe("+2.5%");
    expect(formatBp(0)).toBe("0%");
    expect(formatBp(1000, { signed: false })).toBe("10%");
  });
});
