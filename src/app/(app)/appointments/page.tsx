import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarDays, Plus } from "lucide-react";
import { StatusBadge } from "@/components/appointments/status-badge";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { nextStatuses, type AppointmentStatus } from "@/domain/appointments/status";
import { formatDateTime } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import { setAppointmentStatusAction } from "@/server/actions/appointments";
import { requireBusiness } from "@/server/auth/session";
import { listAppointments } from "@/server/db/appointments";

export const metadata: Metadata = { title: "Appointments" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const ACTION_LABELS: Record<AppointmentStatus, string> = {
  completed: "Complete",
  cancelled: "Cancel",
  no_show: "No-show",
  scheduled: "Reopen",
};

export default function AppointmentsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Appointments"
        description="Book visits and track what happened. Completing an appointment doesn't record payment; record the sale separately."
        actions={
          <Link href="/appointments/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> New appointment
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <AppointmentsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function AppointmentsContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const view = params.view === "past" ? "past" : "upcoming";
  const { business } = await requireBusiness();
  const appointments = await listAppointments(business.id, { view, now: new Date() });

  return (
    <div className="space-y-4">
      <nav aria-label="Appointment views" className="flex gap-1">
        {(["upcoming", "past"] as const).map((v) => (
          <Link
            key={v}
            href={v === "upcoming" ? "/appointments" : "/appointments?view=past"}
            aria-current={view === v ? "page" : undefined}
            className={cn(buttonVariants({ variant: view === v ? "secondary" : "ghost", size: "sm" }), "capitalize")}
          >
            {v}
          </Link>
        ))}
      </nav>

      {appointments.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={view === "upcoming" ? "No upcoming appointments" : "No past appointments"}
          description={
            view === "upcoming"
              ? "Book an appointment to see it here."
              : "Appointments move here once their start time has passed."
          }
          action={
            view === "upcoming" && (
              <Link href="/appointments/new" className={buttonVariants()}>
                Book an appointment
              </Link>
            )
          }
        />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Service</TableHead>
                <TableHead className="text-right">Price</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {appointments.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(a.startsAt, business.timezone)}</TableCell>
                  <TableCell className="font-medium">
                    {a.customer.id ? (
                      <Link href={`/customers/${a.customer.id}`} className="hover:underline">
                        {a.customer.name}
                      </Link>
                    ) : (
                      a.customer.name
                    )}
                  </TableCell>
                  <TableCell>{a.serviceName}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatCents(a.priceCents)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <StatusBadge status={a.status} />
                      {a.hasSale && <Badge variant="secondary">Paid</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {/* Payment is explicit and separate from status (PRD M4/M5). */}
                      {!a.hasSale && a.status !== "scheduled" && (
                        <Link
                          href={`/finances/sales/new?appointment=${a.id}`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                          aria-label={`Record sale: ${a.customer.name}, ${a.serviceName}`}
                        >
                          Record sale
                        </Link>
                      )}
                      {nextStatuses(a.status).map((to) => (
                        <form key={to} action={setAppointmentStatusAction}>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="status" value={to} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="sm"
                            aria-label={`${ACTION_LABELS[to]}: ${a.customer.name}, ${a.serviceName}`}
                          >
                            {ACTION_LABELS[to]}
                          </Button>
                        </form>
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
