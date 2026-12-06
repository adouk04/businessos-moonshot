import { describe, expect, it } from "vitest";
import { divRound, type PricingInput, simulatePricing, simulateScenarios } from "./pricing";

// $50 service, +10% price, 100 appointments, -5% demand, $20 variable cost.
const base: PricingInput = {
  currentPriceCents: 5000,
  priceChangeBp: 1000,
  baselineVolume: 100,
  demandChangeBp: -500,
  variableCostCents: 2000,
};

describe("divRound", () => {
  it("rounds halves away from zero", () => {
    expect(divRound(5n, 2n)).toBe(3n);
    expect(divRound(-5n, 2n)).toBe(-3n);
    expect(divRound(4n, 3n)).toBe(1n);
    expect(divRound(-4n, 3n)).toBe(-1n);
    expect(divRound(0n, 7n)).toBe(0n);
    expect(() => divRound(1n, 0n)).toThrow();
  });
});

describe("simulatePricing (hand-calculated)", () => {
  it("price increase with some lost demand", () => {
    // p1 = 55.00, v1 = 95. R0 = 5000.00, R1 = 5225.00.
    // C0 = 30.00 x 100 = 3000.00, C1 = 35.00 x 95 = 3325.00.
    // v* = 3000.00 / 35.00 = 85.714... -> 86 appointments; 85.714/100 - 1 = -14.2857% -> -14.28% (rounded up).
    expect(simulatePricing(base)).toEqual({
      newPriceCents: 5500,
      projectedVolume: 95,
      currentRevenueCents: 500000,
      projectedRevenueCents: 522500,
      revenueChangeCents: 22500,
      hasCost: true,
      currentContributionCents: 300000,
      projectedContributionCents: 332500,
      contributionChangeCents: 32500,
      breakEven: { kind: "volume", volume: 300000 / 3500, minAppointments: 86, breakEvenDemandChangeBp: -1428 },
    });
  });

  it("without a cost, contribution equals revenue and break-even keeps current revenue", () => {
    // v* = 5000.00 / 55.00 = 90.909 -> 91; -9.0909% -> -9.09%.
    const r = simulatePricing({ ...base, variableCostCents: null });
    expect(r.hasCost).toBe(false);
    expect(r.currentContributionCents).toBe(r.currentRevenueCents);
    expect(r.breakEven).toEqual({ kind: "volume", volume: 500000 / 5500, minAppointments: 91, breakEvenDemandChangeBp: -909 });
  });

  it("price drop needs more volume to break even", () => {
    // p1 = 40.00, v1 = 110: R1 = 4400.00 (-600.00). C1 = 20.00 x 110 = 2200.00 (-800.00).
    // v* = 3000.00 / 20.00 = 150 -> +50%.
    const r = simulatePricing({ ...base, priceChangeBp: -2000, demandChangeBp: 1000 });
    expect(r).toMatchObject({
      newPriceCents: 4000,
      projectedRevenueCents: 440000,
      revenueChangeCents: -60000,
      projectedContributionCents: 220000,
      contributionChangeCents: -80000,
      breakEven: { kind: "volume", volume: 150, minAppointments: 150, breakEvenDemandChangeBp: 5000 },
    });
  });

  it("rounds once at the end, not per step", () => {
    // p1 = 10.05 x 1.05 = 10.5525 (shown as $10.55); R1 = 10.5525 x 2 = 21.105 -> $21.11 (not 10.55 x 2 = 21.10).
    const r = simulatePricing({
      currentPriceCents: 1005,
      priceChangeBp: 500,
      baselineVolume: 2,
      demandChangeBp: 0,
      variableCostCents: null,
    });
    expect(r.newPriceCents).toBe(1055);
    expect(r.projectedRevenueCents).toBe(2111);
  });

  it("zero volume gives zeros and any volume breaks even", () => {
    const r = simulatePricing({ ...base, baselineVolume: 0 });
    expect(r).toMatchObject({
      projectedVolume: 0,
      currentRevenueCents: 0,
      projectedRevenueCents: 0,
      contributionChangeCents: 0,
      breakEven: { kind: "any" },
    });
  });

  it("break-even is undefined when the new price doesn't cover the cost", () => {
    // p1 = 20.00 = cost.
    expect(simulatePricing({ ...base, priceChangeBp: -6000 }).breakEven).toEqual({ kind: "undefined" });
    // p1 = 20.00 < cost 30.00: each appointment loses 10.00 -> C1 = -1000.00 at 100 appointments.
    const r = simulatePricing({ ...base, priceChangeBp: -6000, demandChangeBp: 0, variableCostCents: 3000 });
    expect(r.breakEven).toEqual({ kind: "undefined" });
    expect(r.projectedContributionCents).toBe(-100000);
  });

  it("when cost is at or above today's price, any volume matches today's contribution", () => {
    // C0 = (20.00 - 25.00) x 100 = -500.00; p1 = 30.00 > cost.
    const r = simulatePricing({ ...base, currentPriceCents: 2000, priceChangeBp: 5000, variableCostCents: 2500 });
    expect(r.currentContributionCents).toBe(-50000);
    expect(r.breakEven).toEqual({ kind: "any" });
  });

  it("a -100% price gives zero revenue", () => {
    expect(simulatePricing({ ...base, priceChangeBp: -10000 }).projectedRevenueCents).toBe(0);
  });

  it("rejects impossible or non-integer inputs", () => {
    expect(() => simulatePricing({ ...base, priceChangeBp: -10001 })).toThrow(RangeError);
    expect(() => simulatePricing({ ...base, demandChangeBp: -10001 })).toThrow(RangeError);
    expect(() => simulatePricing({ ...base, baselineVolume: -1 })).toThrow(RangeError);
    expect(() => simulatePricing({ ...base, currentPriceCents: 10.5 })).toThrow(TypeError);
  });
});

describe("simulateScenarios", () => {
  it("runs the same formula with each scenario's demand change", () => {
    const { demandChangeBp: _unused, ...rest } = base;
    void _unused;
    const s = simulateScenarios(rest, { pessimistic: -2000, baseline: -500, optimistic: 0 });
    expect(s.baseline).toEqual(simulatePricing(base));
    expect(s.pessimistic.projectedRevenueCents).toBe(440000); // 55.00 x 80
    expect(s.optimistic.projectedRevenueCents).toBe(550000); // 55.00 x 100
  });
});
