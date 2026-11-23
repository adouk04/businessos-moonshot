import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppointmentForm } from "@/components/appointments/appointment-form";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCents } from "@/lib/money";
import { idSchema } from "@/schemas/common";
import { createAppointmentAction } from "@/server/actions/appointments";
import { requireBusiness } from "@/server/auth/session";
import { listCustomers } from "@/server/db/customers";
import { listServices } from "@/server/db/services";

export const metadata: Metadata = { title: "New appointment" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewAppointmentPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="New appointment" description="Book a customer for a service." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <BookingForm searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function BookingForm({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const requested = typeof params.customer === "string" ? params.customer : undefined;
  const { business } = await requireBusiness();
  const [customers, services] = await Promise.all([
    listCustomers(business.id, { limit: 1000 }),
    listServices(business.id, { activeOnly: true }),
  ]);

  if (customers.length === 0 || services.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-3 text-sm">
          <p>To book an appointment you need at least one customer and one active service.</p>
          <div className="flex gap-2">
            {customers.length === 0 && (
              <Link href="/customers/new" className={buttonVariants({ variant: "outline" })}>
                Add a customer
              </Link>
            )}
            {services.length === 0 && (
              <Link href="/services/new" className={buttonVariants({ variant: "outline" })}>
                Add a service
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // Preselect only a customer that is in this business's active list.
  const defaultCustomerId =
    requested && idSchema.safeParse(requested).success && customers.some((c) => c.id === requested)
      ? requested
      : undefined;

  return (
    <AppointmentForm
      action={createAppointmentAction}
      timeZone={business.timezone}
      defaultCustomerId={defaultCustomerId}
      customers={customers.map((c) => ({ id: c.id, label: c.phone ? `${c.name} (${c.phone})` : c.name }))}
      services={services.map((s) => ({
        id: s.id,
        label: `${s.name}: ${formatCents(s.priceCents)}, ${s.durationMinutes} min`,
      }))}
    />
  );
}
