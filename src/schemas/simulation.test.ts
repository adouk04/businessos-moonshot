import { describe, expect, it } from "vitest";
import { simulatorSchema } from "./simulation";

const valid = {
  price: "50",
  change: "10",
  volume: "100",
  pessimistic: "-15",
  baseline: "-5",
  optimistic: "0",
  cost: "",
};

const errorsFor = (input: Record<string, string>) => {
  const r = simulatorSchema.safeParse(input);
  return r.success ? {} : r.error.flatten().fieldErrors;
};

describe("simulatorSchema", () => {
  it("converts dollars to cents and percents to basis points", () => {
    expect(simulatorSchema.parse({ ...valid, cost: "12.50" })).toEqual({
      price: 5000,
      change: 1000,
      volume: 100,
      pessimistic: -1500,
      baseline: -500,
      optimistic: 0,
      cost: 1250,
    });
  });

  it("treats a blank cost as unknown", () => {
    expect(simulatorSchema.parse(valid).cost).toBeNull();
  });

  it("rejects bad input with friendly field messages", () => {
    expect(errorsFor({ ...valid, price: "0" }).price?.[0]).toBe("The current price must be more than $0.");
    expect(errorsFor({ ...valid, price: "abc" }).price?.[0]).toMatch(/valid current price/);
    expect(errorsFor({ ...valid, change: "-101" }).change?.[0]).toBe("The price change must be between -100% and 1000%.");
    expect(errorsFor({ ...valid, change: "ten" }).change?.[0]).toMatch(/as a percent/);
    expect(errorsFor({ ...valid, volume: "2.5" }).volume?.[0]).toMatch(/whole number/);
    expect(errorsFor({ ...valid, volume: "" }).volume?.[0]).toMatch(/whole number/);
  });

  it("keeps scenarios in order: pessimistic <= expected <= optimistic", () => {
    expect(errorsFor({ ...valid, pessimistic: "0" }).pessimistic?.[0]).toMatch(/can't be better/);
    expect(errorsFor({ ...valid, optimistic: "-10" }).optimistic?.[0]).toMatch(/can't be worse/);
    expect(simulatorSchema.safeParse({ ...valid, pessimistic: "-5", optimistic: "-5" }).success).toBe(true);
  });
});
