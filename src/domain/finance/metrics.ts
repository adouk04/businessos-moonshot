/**
 * Finance metrics (ARCHITECTURE.md §6). Pure functions over integer cents.
 *
 *   revenue  = Σ sale amounts in range
 *   expenses = Σ expense amounts in range
 *   surplus  = revenue − expenses   ("estimated operating surplus": NOT net profit)
 *   average  = revenue / number of sales, rounded half up; null when no sales
 *
 * Ranges are inclusive calendar dates in the business timezone ("YYYY-MM-DD"),
 * compared as strings (ISO dates sort correctly).
 */
import { addDays, daysInclusive, monthKey } from "@/lib/calendar";

export type DateRange = { from: string; to: string };
export type LedgerEntry = { kind: "sale" | "expense"; amountCents: number; occurredOn: string };

export const inRange = (date: string, range: DateRange) => date >= range.from && date <= range.to;

/** Integer division rounded half up. Both arguments must be integers, d > 0. */
export function divideRoundHalfUp(n: number, d: number): number {
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0) {
    throw new RangeError(`divideRoundHalfUp needs integers and d > 0, got ${n}/${d}`);
  }
  const q = Math.floor(n / d);
  const r = n - q * d;
  return 2 * r >= d ? q + 1 : q;
}

export type LedgerSummary = {
  revenueCents: number;
  expenseCents: number;
  surplusCents: number;
  saleCount: number;
  expenseCount: number;
  averageSaleCents: number | null;
};

export function summarizeLedger(entries: readonly LedgerEntry[], range: DateRange): LedgerSummary {
  let revenueCents = 0;
  let expenseCents = 0;
  let saleCount = 0;
  let expenseCount = 0;
  for (const e of entries) {
    if (!inRange(e.occurredOn, range)) continue;
    if (e.kind === "sale") {
      revenueCents += e.amountCents;
      saleCount++;
    } else {
      expenseCents += e.amountCents;
      expenseCount++;
    }
  }
  return {
    revenueCents,
    expenseCents,
    surplusCents: revenueCents - expenseCents,
    saleCount,
    expenseCount,
    averageSaleCents: saleCount > 0 ? divideRoundHalfUp(revenueCents, saleCount) : null,
  };
}

export type TrendPoint = { key: string; revenueCents: number; expenseCents: number };
export type Trend = { bucket: "day" | "month"; points: TrendPoint[] };

/** Ranges longer than this are bucketed by month instead of by day. */
export const MAX_DAILY_BUCKETS = 92;

/** Revenue and expenses per day (or per month for long ranges), zero-filled. */
export function ledgerTrend(entries: readonly LedgerEntry[], range: DateRange): Trend {
  const bucket = daysInclusive(range.from, range.to) > MAX_DAILY_BUCKETS ? "month" : "day";
  const keyOf = (date: string) => (bucket === "day" ? date : monthKey(date));

  const points = new Map<string, TrendPoint>();
  for (let d = range.from; d <= range.to; d = addDays(d, 1)) {
    const key = keyOf(d);
    if (!points.has(key)) points.set(key, { key, revenueCents: 0, expenseCents: 0 });
  }
  for (const e of entries) {
    if (!inRange(e.occurredOn, range)) continue;
    const p = points.get(keyOf(e.occurredOn))!;
    if (e.kind === "sale") p.revenueCents += e.amountCents;
    else p.expenseCents += e.amountCents;
  }
  return { bucket, points: [...points.values()] };
}

export type ServiceSale = {
  amountCents: number;
  occurredOn: string;
  service: { id: string; name: string } | null;
};
export type TopService = { serviceId: string; serviceName: string; revenueCents: number; saleCount: number };

/**
 * Services ranked by recorded sale revenue in range. Only sales linked to an
 * appointment carry a service; unlinked sales are left out (and the UI says so).
 * Ties break by name so the order is stable.
 */
export function topServices(sales: readonly ServiceSale[], range: DateRange, limit = 5): TopService[] {
  const byId = new Map<string, TopService>();
  for (const s of sales) {
    if (!s.service || !inRange(s.occurredOn, range)) continue;
    const t = byId.get(s.service.id) ?? {
      serviceId: s.service.id,
      serviceName: s.service.name,
      revenueCents: 0,
      saleCount: 0,
    };
    t.revenueCents += s.amountCents;
    t.saleCount++;
    byId.set(s.service.id, t);
  }
  return [...byId.values()]
    .sort((a, b) => b.revenueCents - a.revenueCents || a.serviceName.localeCompare(b.serviceName))
    .slice(0, limit);
}

export type AppointmentCounts = { booked: number; completed: number; noShow: number; cancelled: number };

/** "booked" excludes cancelled appointments. */
export function countAppointments(statuses: readonly string[]): AppointmentCounts {
  const c = { booked: 0, completed: 0, noShow: 0, cancelled: 0 };
  for (const s of statuses) {
    if (s === "cancelled") {
      c.cancelled++;
      continue;
    }
    c.booked++;
    if (s === "completed") c.completed++;
    if (s === "no_show") c.noShow++;
  }
  return c;
}
