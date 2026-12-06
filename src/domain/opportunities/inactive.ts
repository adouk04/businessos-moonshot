import { daysInclusive } from "@/lib/calendar";

/**
 * Inactive-customer detection (PRD M7). Pure and deterministic: the same
 * history, settings and day always give the same opportunities.
 *
 * Rules:
 * 1. Only completed appointments count as visits.
 * 2. >= minVisitsForInterval visits: personal interval = median gap (days)
 *    between consecutive visits; flagged when days since the last visit
 *    > interval x OVERDUE_MULTIPLIER.
 * 3. 2 to (min - 1) visits: flagged when days since > the business fallback.
 * 4. 0-1 visits: never flagged (not a repeat customer yet).
 * 6. Customers with a future scheduled appointment are excluded.
 * 7. One opportunity per customer.
 * 8. Estimated value = price of the most recent completed visit (an estimate).
 */

export const OVERDUE_MULTIPLIER = 1.5;

export type Visit = {
  /** Calendar date of the completed appointment in the business timezone (YYYY-MM-DD). */
  day: string;
  priceCents: number;
};

export type CustomerHistory = {
  customerId: string;
  customerName: string;
  /** Completed appointments only, in any order. */
  visits: Visit[];
  hasUpcomingAppointment: boolean;
};

export type OpportunitySettings = {
  minVisitsForInterval: number;
  fallbackDays: number;
};

export type Opportunity = {
  customerId: string;
  customerName: string;
  basis: "personal" | "fallback";
  visitCount: number;
  /** Median gap between visits (may end in .5); null when the fallback applies. */
  typicalIntervalDays: number | null;
  /** Flagged once daysSinceLastVisit is greater than this. */
  thresholdDays: number;
  daysSinceLastVisit: number;
  lastVisitDay: string;
  estimatedValueCents: number;
  reason: string;
};

/** Whole days from `from` to `to` (same day = 0). */
export function daysBetween(from: string, to: string): number {
  return daysInclusive(from, to) - 1;
}

/** Median of a non-empty list; the mean of the two middle values for an even count. */
export function median(values: number[]): number {
  if (values.length === 0) throw new RangeError("median of an empty list");
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Completed appointments grouped into visits: several appointments on the same
 * day are one visit (otherwise a 0-day gap would distort the median), and
 * that visit's value is their total. Sorted oldest first.
 */
export function visitDays(appointments: Visit[]): Visit[] {
  const byDay = new Map<string, number>();
  for (const a of appointments) byDay.set(a.day, (byDay.get(a.day) ?? 0) + a.priceCents);
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([day, priceCents]) => ({ day, priceCents }));
}

const plural =(n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const fmtDays = (n: number) => (Number.isInteger(n) ? plural(n, "day") : `${n} days`);

export function evaluateCustomer(
  history: CustomerHistory,
  settings: OpportunitySettings,
  today: string,
): Opportunity | null {
  if (history.hasUpcomingAppointment) return null;
  const visits = visitDays(history.visits);
  const visitCount = visits.length;
  if (visitCount < 2) return null;
  const last = visits[visitCount - 1];
  const daysSince = daysBetween(last.day, today);

  let basis: Opportunity["basis"];
  let typical: number | null;
  let threshold: number;
  if (visitCount >= settings.minVisitsForInterval) {
    const gaps = visits.slice(1).map((v, i) => daysBetween(visits[i].day, v.day));
    typical = median(gaps);
    threshold = typical * OVERDUE_MULTIPLIER;
    basis = "personal";
  } else {
    typical = null;
    threshold = settings.fallbackDays;
    basis = "fallback";
  }

  if (!(daysSince > threshold)) return null;

  const reason =
    basis === "personal"
      ? `Usually returns every ${fmtDays(typical as number)} (median of ${plural(visitCount - 1, "gap")} between ` +
        `${visitCount} visits); last visit was ${plural(daysSince, "day")} ago, more than ${OVERDUE_MULTIPLIER}x that.`
      : `${visitCount} visits so far, not enough for a personal pattern (needs ${settings.minVisitsForInterval}), ` +
        `so your ${settings.fallbackDays}-day default applies; last visit was ${plural(daysSince, "day")} ago.`;

  return {
    customerId: history.customerId,
    customerName: history.customerName,
    basis,
    visitCount,
    typicalIntervalDays: typical,
    thresholdDays: threshold,
    daysSinceLastVisit: daysSince,
    lastVisitDay: last.day,
    estimatedValueCents: last.priceCents,
    reason,
  };
}

/**
 * All overdue customers, most overdue first (days since / threshold), then by
 * name. Each customer appears at most once.
 */
export function detectInactiveCustomers(
  histories: CustomerHistory[],
  settings: OpportunitySettings,
  today: string,
): Opportunity[] {
  const seen = new Set<string>();
  const out: Opportunity[] = [];
  for (const h of histories) {
    if (seen.has(h.customerId)) continue;
    seen.add(h.customerId);
    const o = evaluateCustomer(h, settings, today);
    if (o) out.push(o);
  }
  return out.sort(
    (a, b) =>
      b.daysSinceLastVisit / b.thresholdDays - a.daysSinceLastVisit / a.thresholdDays ||
      a.customerName.localeCompare(b.customerName),
  );
}
