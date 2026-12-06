import { describe, expect, it } from "vitest";
import {
  type CustomerHistory,
  daysBetween,
  detectInactiveCustomers,
  evaluateCustomer,
  median,
  visitDays,
} from "./inactive";

const settings = { minVisitsForInterval: 3, fallbackDays: 45 };

const customer = (days: string[], opts: Partial<CustomerHistory> = {}): CustomerHistory => ({
  customerId: opts.customerId ?? "c1",
  customerName: opts.customerName ?? "Ana",
  visits: days.map((day, i) => ({ day, priceCents: 1000 * (i + 1) })),
  hasUpcomingAppointment: false,
  ...opts,
});

describe("helpers", () => {
  it("daysBetween counts whole calendar days", () => {
    expect(daysBetween("2026-01-31", "2026-03-02")).toBe(30); // 28-day February
    expect(daysBetween("2026-03-01", "2026-03-01")).toBe(0);
  });

  it("median handles odd, even and unsorted input", () => {
    expect(median([30, 10, 20])).toBe(20);
    expect(median([40, 10, 30, 20])).toBe(25);
    expect(median([7])).toBe(7);
    expect(() => median([])).toThrow();
  });

  it("visitDays merges same-day appointments into one visit and sums their value", () => {
    expect(
      visitDays([
        { day: "2026-02-01", priceCents: 500 },
        { day: "2026-01-01", priceCents: 100 },
        { day: "2026-02-01", priceCents: 250 },
      ]),
    ).toEqual([
      { day: "2026-01-01", priceCents: 100 },
      { day: "2026-02-01", priceCents: 750 },
    ]);
  });
});

describe("rule 4: 0-1 visits are never flagged", () => {
  it.each([[[]], [["2025-01-01"]]])("visits %j", (days) => {
    expect(evaluateCustomer(customer(days), settings, "2026-12-01")).toBeNull();
  });

  it("two appointments on the same day are still one visit", () => {
    expect(evaluateCustomer(customer(["2025-01-01", "2025-01-01"]), settings, "2026-12-01")).toBeNull();
  });
});

describe("rule 3: fallback threshold for 2 to min-1 visits", () => {
  const ana = customer(["2026-08-01", "2026-10-01"]);

  it("is not flagged at exactly the fallback (strictly greater than)", () => {
    expect(evaluateCustomer(ana, settings, "2026-11-15")).toBeNull(); // 45 days
  });

  it("is flagged one day past the fallback, with the reason", () => {
    const o = evaluateCustomer(ana, settings, "2026-11-16"); // 46 days
    expect(o).toMatchObject({
      basis: "fallback",
      visitCount: 2,
      typicalIntervalDays: null,
      thresholdDays: 45,
      daysSinceLastVisit: 46,
      lastVisitDay: "2026-10-01",
      estimatedValueCents: 2000,
    });
    expect(o?.reason).toBe(
      "2 visits so far, not enough for a personal pattern (needs 3), so your 45-day default applies; last visit was 46 days ago.",
    );
  });

  it("uses the business's configured fallback", () => {
    expect(evaluateCustomer(ana, { ...settings, fallbackDays: 60 }, "2026-11-16")).toBeNull();
  });
});

describe("rule 2: personal interval = median gap x 1.5", () => {
  // Gaps 30 and 30 (Jan 1 -> Jan 31 -> Mar 2): median 30, threshold 45.
  const ben = customer(["2026-01-01", "2026-01-31", "2026-03-02"], { customerName: "Ben" });

  it("is not flagged at exactly 1.5x", () => {
    expect(evaluateCustomer(ben, settings, "2026-04-16")).toBeNull(); // 45 days
  });

  it("is flagged past 1.5x, valued at the last visit's price", () => {
    const o = evaluateCustomer(ben, settings, "2026-04-17"); // 46 days
    expect(o).toMatchObject({
      basis: "personal",
      visitCount: 3,
      typicalIntervalDays: 30,
      thresholdDays: 45,
      daysSinceLastVisit: 46,
      estimatedValueCents: 3000,
    });
    expect(o?.reason).toBe(
      "Usually returns every 30 days (median of 2 gaps between 3 visits); last visit was 46 days ago, more than 1.5x that.",
    );
  });

  it("uses the median, not the mean (an even number of gaps averages the middle two)", () => {
    // Gaps 10, 20, 30, 40 -> median 25 -> threshold 37.5. Last visit Apr 11.
    const c = customer(["2026-01-01", "2026-01-11", "2026-01-31", "2026-03-02", "2026-04-11"]);
    expect(evaluateCustomer(c, settings, "2026-05-18")).toBeNull(); // 37 days
    expect(evaluateCustomer(c, settings, "2026-05-19")).toMatchObject({ typicalIntervalDays: 25, thresholdDays: 37.5 });
  });

  it("switches from fallback to personal exactly at minVisitsForInterval", () => {
    // Two visits 10 days apart: fallback (45) at min 3, personal (15) at min 2.
    const c = customer(["2026-01-01", "2026-01-11"]);
    expect(evaluateCustomer(c, settings, "2026-02-01")).toBeNull(); // 21 days < 45
    expect(evaluateCustomer(c, { ...settings, minVisitsForInterval: 2 }, "2026-02-01")).toMatchObject({
      basis: "personal",
      thresholdDays: 15,
    });
  });

  it("a long-standing customer is not flagged early just for a long history", () => {
    const c = customer(["2026-01-01", "2026-04-01", "2026-07-01", "2026-10-01"]); // ~91-day gaps
    expect(evaluateCustomer(c, settings, "2026-12-01")).toBeNull(); // 61 days
  });
});

describe("rule 6 and edge cases", () => {
  it("excludes customers who already have an upcoming appointment", () => {
    const c = customer(["2025-01-01", "2025-02-01"], { hasUpcomingAppointment: true });
    expect(evaluateCustomer(c, settings, "2026-12-01")).toBeNull();
  });

  it("is not flagged when the last completed visit is in the future", () => {
    expect(evaluateCustomer(customer(["2026-01-01", "2027-01-01"]), settings, "2026-12-01")).toBeNull();
  });

  it("values a same-day multi-appointment last visit at its total", () => {
    const c: CustomerHistory = {
      ...customer([]),
      visits: [
        { day: "2026-01-01", priceCents: 4000 },
        { day: "2026-03-01", priceCents: 4000 },
        { day: "2026-03-01", priceCents: 2500 },
      ],
    };
    expect(evaluateCustomer(c, settings, "2026-06-01")?.estimatedValueCents).toBe(6500);
  });
});

describe("detectInactiveCustomers", () => {
  const today = "2026-12-01";

  it("returns one opportunity per customer, most overdue first, then by name", () => {
    const result = detectInactiveCustomers(
      [
        customer(["2026-01-01", "2026-09-01"], { customerId: "a", customerName: "Zed" }), // 91 / 45
        customer(["2026-01-01", "2026-10-01"], { customerId: "b", customerName: "Amy" }), // 61 / 45
        customer(["2026-01-01", "2026-10-01"], { customerId: "c", customerName: "Bea" }), // 61 / 45
        customer(["2026-01-01", "2026-11-20"], { customerId: "d", customerName: "Cal" }), // 11, not due
        customer(["2026-01-01", "2026-09-01"], { customerId: "a", customerName: "Zed" }), // duplicate
      ],
      settings,
      today,
    );
    expect(result.map((o) => o.customerName)).toEqual(["Zed", "Amy", "Bea"]);
  });

  it("returns nothing for no customers", () => {
    expect(detectInactiveCustomers([], settings, today)).toEqual([]);
  });
});
