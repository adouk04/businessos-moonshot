import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusBadge } from "@/components/appointments/status-badge";
import { SaleForm } from "@/components/finances/sale-form";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { STATUS_LABELS } from "@/domain/appointments/status";
import { formatDateTime, todayIn, utcToZonedLocal } from "@/lib/dates";
import { centsToDollarInput, formatCents } from "@/lib/money";
import { idSchema } from "@/schemas/common";
import { createSaleAction } from "@/server/actions/transactions";
import { requireBusiness } from "@/server/auth/session";
import { listCustomers } from "@/server/db/customers";
import { getAppointmentForSale } from "@/server/db/transactions";

export const metadata: Metadata = { title: "Record sale" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewSalePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Record sale" description="Record a payment you received. Amounts are stored exactly, to the cent." />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <SaleFormForRequest searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SaleFormForRequest({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requested = typeof params.appointment === "string" ? params.appointment : undefined;
  const { business } = await requireBusiness();
  const today = todayIn(business.timezone);

  if (requested && idSchema.safeParse(requested).success) {
    const appt = await getAppointmentForSale(business.id, requested);
    if (appt) {
      if (appt.hasSale) {
        return (
          <Card>
            <CardContent className="space-y-3 text-sm">
              <p>A sale is already recorded for this appointment, so it can&apos;t be paid twice.</p>
              <Link href={`/customers/${appt.customer.id}`} className={buttonVariants({ variant: "outline" })}>
                View {appt.customer.name}
              </Link>
            </CardContent>
          </Card>
        );
      }
      // Default the date to the appointment's day, unless it's in the future.
      const apptDay = utcToZonedLocal(appt.startsAt, business.timezone).slice(0, 10);
      return (
        <div className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-medium">{appt.customer.name}</span>
              <span>{appt.serviceName}</span>
              <span className="text-muted-foreground">{formatDateTime(appt.startsAt, business.timezone)}</span>
              <span className="tabular-nums">Booked at {formatCents(appt.priceCents)}</span>
              <StatusBadge status={appt.status} />
            </CardContent>
          </Card>
          <SaleForm
            action={createSaleAction}
            appointment={{
              id: appt.id,
              completed: appt.status === "completed",
              statusLabel: STATUS_LABELS[appt.status],
            }}
            defaults={{ amountCents: centsToDollarInput(appt.priceCents), occurredOn: apptDay > today ? today : apptDay }}
          />
        </div>
      );
    }
  }

  const customers = await listCustomers(business.id, { limit: 1000 });
  return (
    <SaleForm
      action={createSaleAction}
      defaults={{ amountCents: "", occurredOn: today }}
      customers={customers.map((c) => ({ id: c.id, label: c.phone ? `${c.name} (${c.phone})` : c.name }))}
    />
  );
}
