import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarPlus, Lightbulb, UserRoundSearch } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { KpiCard } from "@/components/kpi-card";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { detectInactiveCustomers, OVERDUE_MULTIPLIER } from "@/domain/opportunities/inactive";
import { formatCalendarDate, todayIn } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { requireBusiness } from "@/server/auth/session";
import { customerHistoriesForOpportunities } from "@/server/db/opportunities";

export const metadata: Metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Repeat customers who are overdue to come back, based on their own visit pattern. Nothing here contacts anyone; you decide what to do."
      />
      <Suspense fallback={<ListSkeleton />}>
        <OpportunitiesContent />
      </Suspense>
    </>
  );
}

async function OpportunitiesContent() {
  const { business } = await requireBusiness();
  const now = new Date();
  const settings = {
    minVisitsForInterval: business.minVisitsForInterval,
    fallbackDays: business.returnIntervalFallbackDays,
  };
  const histories = await customerHistoriesForOpportunities(business.id, business.timezone, now);
  // All detection logic is the pure domain function (src/domain/opportunities).
  const opportunities = detectInactiveCustomers(histories, settings, todayIn(business.timezone, now));
  const totalCents = opportunities.reduce((sum, o) => sum + o.estimatedValueCents, 0);

  const rules = (
    <Card>
      <CardContent className="space-y-1.5 p-5 text-sm text-muted-foreground">
        <h2 className="font-medium text-foreground">How customers are flagged</h2>
        <p>
          Only completed appointments count as visits. Customers with {settings.minVisitsForInterval} or more visits are
          flagged when their last visit is more than {OVERDUE_MULTIPLIER}x their usual gap (the median). Customers with
          fewer visits use your default of {settings.fallbackDays} days. Customers with a booked upcoming appointment, or
          only one visit, are not flagged.{" "}
          <Link href="/settings" className="text-foreground underline underline-offset-2">
            Change these in Settings
          </Link>
          .
        </p>
      </CardContent>
    </Card>
  );

  if (opportunities.length === 0) {
    return (
      <div className="space-y-6">
        <EmptyState
          icon={UserRoundSearch}
          title="No overdue customers right now"
          description={
            histories.length === 0
              ? "Opportunities appear once customers have completed appointments. Mark appointments as completed to build each customer's visit history."
              : "Every repeat customer has visited recently or already has an appointment booked."
          }
        />
        {rules}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        <KpiCard
          label="Customers to win back"
          value={String(opportunities.length)}
          icon={Lightbulb}
          hint="Overdue compared with their usual return"
        />
        <KpiCard
          label="Potential bookings"
          value={formatCents(totalCents)}
          icon={CalendarPlus}
          hint="Estimate, not guaranteed income"
        />
      </div>

      <ul className="space-y-3" aria-label="Overdue customers">
        {opportunities.map((o) => (
          <li key={o.customerId}>
            <Card>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/customers/${o.customerId}`} className="font-medium hover:underline">
                      {o.customerName}
                    </Link>
                    <Badge variant="secondary">
                      {o.basis === "personal" ? "Personal pattern" : "Default threshold"}
                    </Badge>
                  </div>
                  <p className="text-sm">{o.reason}</p>
                  <p className="text-sm text-muted-foreground">
                    Last visit {formatCalendarDate(o.lastVisitDay)} · Estimated booking{" "}
                    <span className="tabular-nums text-foreground">{formatCents(o.estimatedValueCents)}</span>{" "}
                    (estimate, not guaranteed)
                  </p>
                </div>
                <Link
                  href={`/appointments/new?customer=${o.customerId}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                  aria-label={`Book appointment for ${o.customerName}`}
                >
                  Book appointment
                </Link>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {rules}
    </div>
  );
}
