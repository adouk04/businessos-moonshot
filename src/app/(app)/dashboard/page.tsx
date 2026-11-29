import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarCheck, CalendarDays, DollarSign, Receipt, TrendingUp, Wallet } from "lucide-react";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { KpiCard } from "@/components/kpi-card";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { RangeFilter } from "@/components/range-filter";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { countAppointments, ledgerTrend, summarizeLedger, topServices } from "@/domain/finance/metrics";
import { resolveRange } from "@/domain/finance/range";
import { addDays } from "@/lib/calendar";
import { formatCalendarDate, formatChartKey, startOfDayUtc, todayIn } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { categoryLabel } from "@/schemas/transaction";
import { requireBusiness } from "@/server/auth/session";
import { appointmentStatusesBetween } from "@/server/db/appointments";
import { ledgerForRange, listTransactions } from "@/server/db/transactions";

export const metadata: Metadata = { title: "Dashboard" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="How your business is performing. Every figure is calculated from your recorded sales, expenses, and appointments."
      />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function DashboardContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { business } = await requireBusiness();
  const tz = business.timezone;
  const resolved = resolveRange(
    { range: first(params.range), from: first(params.from), to: first(params.to) },
    todayIn(tz),
  );
  const { range } = resolved;

  // Appointment days are counted in the business timezone: [start of `from`, start of the day after `to`).
  const [ledger, statuses, recent] = await Promise.all([
    ledgerForRange(business.id, range),
    appointmentStatusesBetween(business.id, startOfDayUtc(range.from, tz), startOfDayUtc(addDays(range.to, 1), tz)),
    listTransactions(business.id, null, { limit: 5 }),
  ]);

  // All calculations are pure domain functions (src/domain/finance).
  const summary = summarizeLedger(ledger.entries, range);
  const trend = ledgerTrend(ledger.entries, range);
  const top = topServices(ledger.serviceSales, range);
  const counts = countAppointments(statuses);
  const unlinkedSales = ledger.serviceSales.filter((s) => !s.service).length;
  const hasLedger = ledger.entries.length > 0;

  return (
    <div className="space-y-6">
      <RangeFilter basePath="/dashboard" resolved={resolved} />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <KpiCard label="Total revenue" value={formatCents(summary.revenueCents)} icon={DollarSign} hint="From recorded sales" />
        <KpiCard label="Recorded expenses" value={formatCents(summary.expenseCents)} icon={Receipt} hint="From recorded expenses" />
        <KpiCard
          label="Estimated operating surplus"
          value={formatCents(summary.surplusCents)}
          icon={Wallet}
          hint="Revenue minus recorded expenses. Not accounting net profit."
        />
        <KpiCard
          label="Appointments"
          value={String(counts.booked)}
          icon={CalendarDays}
          hint={`Excludes ${counts.cancelled} cancelled`}
        />
        <KpiCard
          label="Completed"
          value={String(counts.completed)}
          icon={CalendarCheck}
          hint={`${counts.noShow} no-show${counts.noShow === 1 ? "" : "s"}`}
        />
        <KpiCard
          label="Average transaction"
          value={summary.averageSaleCents === null ? null : formatCents(summary.averageSaleCents)}
          icon={TrendingUp}
          hint={summary.saleCount === 0 ? "No sales in this period" : `Across ${summary.saleCount} sales`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Revenue and expenses</CardTitle>
        </CardHeader>
        <CardContent>
          {hasLedger ? (
            <RevenueChart
              bucket={trend.bucket}
              points={trend.points.map((p) => ({ ...p, label: formatChartKey(p.key) }))}
            />
          ) : (
            <div className="space-y-3 py-8 text-center text-sm text-muted-foreground">
              <p>No sales or expenses recorded in this period.</p>
              <Link href="/finances/sales/new" className={buttonVariants({ variant: "outline", size: "sm" })}>
                Record a sale
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top services</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {top.length === 0 ? (
              <p className="text-muted-foreground">No sales linked to appointments in this period.</p>
            ) : (
              <ol className="space-y-2" aria-label="Top services">
                {top.map((s) => (
                  <li key={s.serviceId} className="flex items-baseline justify-between gap-2">
                    <span>{s.serviceName}</span>
                    <span className="tabular-nums">
                      {formatCents(s.revenueCents)}{" "}
                      <span className="text-muted-foreground">
                        · {s.saleCount} sale{s.saleCount === 1 ? "" : "s"}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {unlinkedSales > 0 && (
              <p className="text-xs text-muted-foreground">
                {unlinkedSales} sale{unlinkedSales === 1 ? " isn't" : "s aren't"} linked to an appointment, so{" "}
                {unlinkedSales === 1 ? "it isn't" : "they aren't"} counted by service.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {recent.length === 0 ? (
              <p className="text-muted-foreground">Nothing recorded yet.</p>
            ) : (
              <ul className="space-y-2" aria-label="Recent activity">
                {recent.map((t) => (
                  <li key={t.id} className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">
                      <span className="text-muted-foreground">{formatCalendarDate(t.occurredOn)} · </span>
                      {t.kind === "sale" ? (t.customer?.name ?? "Sale") : categoryLabel(t.category)}
                      {t.serviceName && <span className="text-muted-foreground"> · {t.serviceName}</span>}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {t.kind === "expense" ? "−" : ""}
                      {formatCents(t.amountCents)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
