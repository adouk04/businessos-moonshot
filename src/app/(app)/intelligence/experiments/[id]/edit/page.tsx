import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExperimentForm } from "@/components/experiments/experiment-form";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { idSchema } from "@/schemas/common";
import { updateExperimentAction } from "@/server/actions/experiments";
import { requireBusiness } from "@/server/auth/session";
import { getExperiment } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Edit experiment" };

export default function EditExperimentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader title="Edit experiment" description="Update the plan, or record the actual outcome when it ends." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <EditExperiment params={params} />
      </Suspense>
    </>
  );
}

async function EditExperiment({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const x = await getExperiment(business.id, id);
  if (!x) notFound();

  return (
    <ExperimentForm
      action={updateExperimentAction.bind(null, x.id)}
      submitLabel="Save changes"
      cancelHref={`/intelligence/experiments/${x.id}`}
      initial={{
        name: x.name,
        hypothesis: x.hypothesis,
        startDate: x.startDate ?? "",
        endDate: x.endDate ?? "",
        targetMetric: x.targetMetric,
        baselineValue: x.baselineValue,
        proposedAction: x.proposedAction,
        expectedOutcome: x.expectedOutcome,
        actualOutcome: x.actualOutcome,
        notes: x.notes,
      }}
    />
  );
}
