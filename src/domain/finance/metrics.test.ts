import { describe, expect, it } from "vitest";
import {
  countAppointments,
  divideRoundHalfUp,
  ledgerTrend,
  summarizeLedger,
  topServices,
  type LedgerEntry,
} from "./metrics";

// Hand-computed fixture (November 2026). Totals worked out on paper:
//   sales in Nov:    4500 + 3000 + 2550 = 10050 cents (3 sales)
//   expenses in Nov: 12000 + 899        = 12899 cents
//   surplus:         10050 − 12899      = −2849 cents
//   average sale:    10050 / 3 = 3350 exactly
const ledger: LedgerEntry[] = [
  { kind: "sale", amountCents: 4500, occurredOn: "2026-11-01" },
  { kind: "sale", amountCents: 3000, occurredOn: "2026-11-15" },
  { kind: "sale", amountCents: 2550, occurredOn: "2026-11-30" },
  { kind: "expense", amountCents: 12000, occurredOn: "2026-11-01" },
  { kind: "expense", amountCents: 899, occurredOn: "2026-11-20" },
  // Outside the range on both sides:
  { kind: "sale", amountCents: 99999, occurredOn: "2026-10-31" },
  { kind: "expense", amountCents: 99999, occurredOn: "2026-12-01" },
];
const november = { from: "2026-11-01", to: "2026-11-30" };

describe("summarizeLedger", () => {
  it("matches the hand-computed totals, inclusive of both range ends", () => {
    expect(summarizeLedger(ledger, november)).toEqual({
      revenueCents: 10050,
      expenseCents: 12899,
      surplusCents: -2849,
      saleCount: 3,
      expenseCount: 2,
      averageSaleCents: 3350,
    });
  });

  it("returns null average (not 0) when there are no sales", () => {
    const s = summarizeLedger([{ kind: "expense", amountCents: 500, occurredOn: "2026-11-02" }], november);
    expect(s.averageSaleCents).toBeNull();
    expect(s.surplusCents).toBe(-500);
  });

  it("is all zeros for an empty ledger", () => {
    expect(summarizeLedger([], november)).toMatchObject({ revenueCents: 0, expenseCents: 0, surplusCents: 0 });
  });

  it("rounds the average half up", () => {
    // 1000 + 1001 = 2001 / 2 = 1000.5 → 1001
    const s = summarizeLedger(
      [
        { kind: "sale", amountCents: 1000, occurredOn: "2026-11-02" },
        { kind: "sale", amountCents: 1001, occurredOn: "2026-11-03" },
      ],
      november,
    );
    expect(s.averageSaleCents).toBe(1001);
  });
});

describe("divideRoundHalfUp", () => {
  it("rounds .5 up and below .5 down", () => {
    expect(divideRoundHalfUp(10, 4)).toBe(3); // 2.5
    expect(divideRoundHalfUp(10, 3)).toBe(3); // 3.33
    expect(divideRoundHalfUp(11, 3)).toBe(4); // 3.67
    expect(divideRoundHalfUp(0, 7)).toBe(0);
  });

  it("refuses non-integers and zero divisors", () => {
    expect(() => divideRoundHalfUp(1.5, 2)).toThrow(RangeError);
    expect(() => divideRoundHalfUp(1, 0)).toThrow(RangeError);
  });
});

describe("ledgerTrend", () => {
  it("buckets by day with zero-filled gaps for ranges up to 92 days", () => {
    const t = ledgerTrend(ledger, { from: "2026-11-01", to: "2026-11-03" });
    expect(t).toEqual({
      bucket: "day",
      points: [
        { key: "2026-11-01", revenueCents: 4500, expenseCents: 12000 },
        { key: "2026-11-02", revenueCents: 0, expenseCents: 0 },
        { key: "2026-11-03", revenueCents: 0, expenseCents: 0 },
      ],
    });
    expect(ledgerTrend(ledger, november).points).toHaveLength(30);
  });

  it("buckets by month for longer ranges", () => {
    const t = ledgerTrend(ledger, { from: "2026-01-01", to: "2026-12-31" });
    expect(t.bucket).toBe("month");
    expect(t.points).toHaveLength(12);
    expect(t.points.find((p) => p.key === "2026-11")).toEqual({
      key: "2026-11",
      revenueCents: 10050,
      expenseCents: 12899,
    });
    expect(t.points.find((p) => p.key === "2026-10")?.revenueCents).toBe(99999);
  });
});

describe("topServices", () => {
  const cut = { id: "s1", name: "Cut" };
  const beard = { id: "s2", name: "Beard" };
  const color = { id: "s3", name: "Color" };

  it("ranks by revenue, ignores unlinked and out-of-range sales, breaks ties by name", () => {
    const result = topServices(
      [
        { amountCents: 3000, occurredOn: "2026-11-02", service: cut },
        { amountCents: 3000, occurredOn: "2026-11-03", service: cut },
        { amountCents: 6000, occurredOn: "2026-11-04", service: color },
        { amountCents: 6000, occurredOn: "2026-11-05", service: beard },
        { amountCents: 9000, occurredOn: "2026-11-06", service: null },
        { amountCents: 9000, occurredOn: "2026-12-06", service: cut },
      ],
      november,
    );
    expect(result).toEqual([
      { serviceId: "s2", serviceName: "Beard", revenueCents: 6000, saleCount: 1 },
      { serviceId: "s3", serviceName: "Color", revenueCents: 6000, saleCount: 1 },
      { serviceId: "s1", serviceName: "Cut", revenueCents: 6000, saleCount: 2 },
    ]);
  });

  it("respects the limit", () => {
    const sales = [cut, beard, color].map((service) => ({ amountCents: 100, occurredOn: "2026-11-02", service }));
    expect(topServices(sales, november, 2)).toHaveLength(2);
  });
});

describe("countAppointments", () => {
  it("excludes cancelled from booked and counts each outcome", () => {
    expect(countAppointments(["scheduled", "completed", "completed", "no_show", "cancelled"])).toEqual({
      booked: 4,
      completed: 2,
      noShow: 1,
      cancelled: 1,
    });
  });
});
