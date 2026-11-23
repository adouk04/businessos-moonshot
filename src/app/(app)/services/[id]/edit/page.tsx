import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { ServiceForm } from "@/components/services/service-form";
import { centsToDollarInput } from "@/lib/money";
import { idSchema } from "@/schemas/common";
import { updateServiceAction } from "@/server/actions/services";
import { requireBusiness } from "@/server/auth/session";
import { getService } from "@/server/db/services";

export const metadata: Metadata = { title: "Edit service" };

export default function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader
        title="Edit service"
        description="Changing the price affects new bookings only; existing appointments keep the price they were booked at."
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <EditService params={params} />
      </Suspense>
    </>
  );
}

async function EditService({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const service = await getService(business.id, id);
  if (!service) notFound();

  return (
    <ServiceForm
      action={updateServiceAction.bind(null, service.id)}
      submitLabel="Save changes"
      initial={{
        name: service.name,
        priceCents: centsToDollarInput(service.priceCents),
        durationMinutes: String(service.durationMinutes),
      }}
    />
  );
}
