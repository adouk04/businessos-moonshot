/**
 * Pricing simulator (PRD M8, ARCHITECTURE 6a). Pure and deterministic.
 *
 * Inputs are integers: prices and costs in cents, percentage changes in basis
 * points (1% = 100 bp), volume in whole appointments per period. All money is
 * computed exactly with BigInt and rounded ONCE at the end (half away from
 * zero), so results never carry float error.
 *
 *   p1 = p0 (1 + dp)          v1 = v0 (1 + dd)
 *   R0 = p0 v0                R1 = p1 v1
 *   C0 = (p0 - c) v0          C1 = (p1 - c) v1
 *   break-even v* = C0 / (p1 - c), defined only when p1 > c
 *
 * Results are HYPOTHETICAL: they show what the assumptions imply, not a forecast.
 */

export type PricingInput = {
  currentPriceCents: number;
  /** Price change in basis points (1000 = +10%). */
  priceChangeBp: number;
  /** Appointments per period at the current price. */
  baselineVolume: number;
  /** Expected change in volume in basis points (-500 = -5%). */
  demandChangeBp: number;
  /** Variable cost per appointment in cents; null when unknown (treated as 0). */
  variableCostCents: number | null;
};

export type BreakEven =
  /** New price doesn't cover the variable cost: no volume makes up for it. */
  | { kind: "undefined" }
  /** Current contribution is zero or negative, so any volume matches it. */
  | { kind: "any" }
  | {
      kind: "volume";
      /** Exact break-even volume (may be fractional). */
      volume: number;
      /** Smallest whole number of appointments that matches or beats today. */
      minAppointments: number;
      /** Volume change (bp) at break-even: negative = how much demand you can lose; positive = how much you must gain. */
      breakEvenDemandChangeBp: number;
    };

export type PricingResult = {
  newPriceCents: number;
  projectedVolume: number;
  currentRevenueCents: number;
  projectedRevenueCents: number;
  revenueChangeCents: number;
  hasCost: boolean;
  currentContributionCents: number;
  projectedContributionCents: number;
  contributionChangeCents: number;
  breakEven: BreakEven;
};

const BP = 10_000n;

/** Round numerator/denominator (denominator > 0) to the nearest integer, halves away from zero. */
export function divRound(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) throw new RangeError("denominator must be positive");
  const negative = numerator < 0n;
  const abs = negative ? -numerator : numerator;
  const q = (abs * 2n + denominator) / (denominator * 2n);
  return negative ? -q : q;
}

const toNumber = (n: bigint) => {
  const v = Number(n);
  if (!Number.isSafeInteger(v)) throw new RangeError("result out of range");
  return v;
};

function assertInput(i: PricingInput) {
  const ints = [i.currentPriceCents, i.priceChangeBp, i.baselineVolume, i.demandChangeBp, i.variableCostCents ?? 0];
  if (!ints.every(Number.isSafeInteger)) throw new TypeError("pricing inputs must be integers");
  if (i.currentPriceCents < 0 || i.baselineVolume < 0 || (i.variableCostCents ?? 0) < 0) {
    throw new RangeError("price, volume and cost cannot be negative");
  }
  if (i.priceChangeBp < -10_000 || i.demandChangeBp < -10_000) {
    throw new RangeError("a change below -100% is impossible");
  }
}

export function simulatePricing(input: PricingInput): PricingResult {
  assertInput(input);
  const p0 = BigInt(input.currentPriceCents);
  const v0 = BigInt(input.baselineVolume);
  const c = BigInt(input.variableCostCents ?? 0);
  const priceFactor = BP + BigInt(input.priceChangeBp); // p1 = p0 * priceFactor / BP
  const demandFactor = BP + BigInt(input.demandChangeBp); // v1 = v0 * demandFactor / BP

  const r0 = p0 * v0;
  const c0 = (p0 - c) * v0;
  // Scaled by BP*BP so everything stays an exact integer until the final rounding.
  const r1Scaled = p0 * priceFactor * v0 * demandFactor;
  const marginScaled = p0 * priceFactor - c * BP; // (p1 - c) * BP
  const c1Scaled = marginScaled * v0 * demandFactor;
  const r1 = divRound(r1Scaled, BP * BP);
  const c1 = divRound(c1Scaled, BP * BP);

  let breakEven: BreakEven;
  if (marginScaled <= 0n) {
    breakEven = { kind: "undefined" };
  } else if (c0 <= 0n) {
    breakEven = { kind: "any" };
  } else {
    // v* = C0 / (p1 - c) = C0 * BP / marginScaled
    const num = c0 * BP;
    const minAppointments = (num + marginScaled - 1n) / marginScaled; // ceiling
    // v*/v0 - 1 in bp, rounded UP so the stated change still breaks even
    // (v0 > 0 here because c0 > 0).
    const den = marginScaled * v0;
    const breakEvenDemandChangeBp = (num * BP + den - 1n) / den - BP;
    breakEven = {
      kind: "volume",
      volume: Number(num) / Number(marginScaled),
      minAppointments: toNumber(minAppointments),
      breakEvenDemandChangeBp: toNumber(breakEvenDemandChangeBp),
    };
  }

  return {
    newPriceCents: toNumber(divRound(p0 * priceFactor, BP)),
    projectedVolume: (input.baselineVolume * Number(demandFactor)) / 10_000,
    currentRevenueCents: toNumber(r0),
    projectedRevenueCents: toNumber(r1),
    revenueChangeCents: toNumber(r1 - r0),
    hasCost: input.variableCostCents !== null,
    currentContributionCents: toNumber(c0),
    projectedContributionCents: toNumber(c1),
    contributionChangeCents: toNumber(c1 - c0),
    breakEven,
  };
}

export const SCENARIOS = ["pessimistic", "baseline", "optimistic"] as const;
export type Scenario = (typeof SCENARIOS)[number];

/** The same formula run three times; scenarios differ only in the demand change. */
export function simulateScenarios(
  base: Omit<PricingInput, "demandChangeBp">,
  demandChangeBp: Record<Scenario, number>,
): Record<Scenario, PricingResult> {
  return {
    pessimistic: simulatePricing({ ...base, demandChangeBp: demandChangeBp.pessimistic }),
    baseline: simulatePricing({ ...base, demandChangeBp: demandChangeBp.baseline }),
    optimistic: simulatePricing({ ...base, demandChangeBp: demandChangeBp.optimistic }),
  };
}
