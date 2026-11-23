import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ServiceForm } from "@/components/services/service-form";
import { createServiceAction } from "@/server/actions/services";

export const metadata: Metadata = { title: "New service" };

// Authorization: the (app) layout gates rendering, and createServiceAction
// calls requireBusiness() itself. This page reads no data.
export default function NewServicePage() {
  return (
    <>
      <PageHeader title="New service" description="Prices are stored exactly, to the cent." />
      <ServiceForm action={createServiceAction} submitLabel="Create service" />
    </>
  );
}
