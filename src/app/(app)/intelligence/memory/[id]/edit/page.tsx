import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { DecisionForm } from "@/components/memory/decision-form";
import { PageHeader } from "@/components/page-header";
import { idSchema } from "@/schemas/common";
import { updateDecisionAction } from "@/server/actions/experiments";
import { requireBusiness } from "@/server/auth/session";
import { getDecision, listExperiments } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Edit decision" };

export default function EditDecisionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader title="Edit decision" description="Add what you observed, or correct the details." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <EditDecision params={params} />
      </Suspense>
    </>
  );
}

async function EditDecision({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const [d, experiments] = await Promise.all([getDecision(business.id, id), listExperiments(business.id)]);
  if (!d) notFound();

  return (
    <DecisionForm
      action={updateDecisionAction.bind(null, d.id)}
      submitLabel="Save changes"
      experiments={experiments.map((x) => ({ id: x.id, name: x.name }))}
      initial={{
        decision: d.decision,
        decidedOn: d.decidedOn,
        reason: d.reason,
        expectedResult: d.expectedResult,
        observedResult: d.observedResult,
        experimentId: d.experiment?.id ?? "",
      }}
    />
  );
}
