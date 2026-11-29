import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseForm } from "@/components/finances/expense-form";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { todayIn } from "@/lib/dates";
import { createExpenseAction } from "@/server/actions/transactions";
import { requireBusiness } from "@/server/auth/session";

export const metadata: Metadata = { title: "Record expense" };

export default function NewExpensePage() {
  return (
    <>
      <PageHeader title="Record expense" description="Rent, supplies, wages and other costs of running the business." />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <ExpenseFormWithDefaults />
      </Suspense>
    </>
  );
}

// Needs the business timezone to default the date to the business's "today".
async function ExpenseFormWithDefaults() {
  const { business } = await requireBusiness();
  return <ExpenseForm action={createExpenseAction} defaultDate={todayIn(business.timezone)} />;
}
