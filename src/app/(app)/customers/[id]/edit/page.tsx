import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CustomerForm } from "@/components/customers/customer-form";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { idSchema } from "@/schemas/common";
import { updateCustomerAction } from "@/server/actions/customers";
import { requireBusiness } from "@/server/auth/session";
import { getCustomer } from "@/server/db/customers";

export const metadata: Metadata = { title: "Edit customer" };

type Params = Promise<{ id: string }>;

export default function EditCustomerPage({ params }: { params: Params }) {
  return (
    <>
      <PageHeader title="Edit customer" />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <EditCustomer params={params} />
      </Suspense>
    </>
  );
}

async function EditCustomer({ params }: { params: Params }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const customer = await getCustomer(business.id, id);
  if (!customer) notFound();

  return (
    <CustomerForm
      action={updateCustomerAction.bind(null, customer.id)}
      submitLabel="Save changes"
      cancelHref={`/customers/${customer.id}`}
      initial={{
        name: customer.name,
        email: customer.email ?? "",
        phone: customer.phone ?? "",
        notes: customer.notes,
      }}
    />
  );
}
