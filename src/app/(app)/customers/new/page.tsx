import type { Metadata } from "next";
import { CustomerForm } from "@/components/customers/customer-form";
import { PageHeader } from "@/components/page-header";
import { createCustomerAction } from "@/server/actions/customers";

export const metadata: Metadata = { title: "New customer" };

// Authorization: the (app) layout gates rendering, and createCustomerAction
// calls requireBusiness() itself. This page reads no data.
export default function NewCustomerPage() {
  return (
    <>
      <PageHeader title="New customer" description="Only a name is required." />
      <CustomerForm action={createCustomerAction} submitLabel="Create customer" cancelHref="/customers" />
    </>
  );
}
