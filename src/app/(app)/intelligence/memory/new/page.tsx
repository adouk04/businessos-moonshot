import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { DecisionForm } from "@/components/memory/decision-form";
import { PageHeader } from "@/components/page-header";
import { todayIn } from "@/lib/dates";
import { idSchema } from "@/schemas/common";
import { createDecisionAction } from "@/server/actions/experiments";
import { requireBusiness } from "@/server/auth/session";
import { listExperiments } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Log a decision" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewDecisionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Log a decision" description="Record what you decided and why, so you can check later how it turned out." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <NewDecision searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewDecision({ searchParams }: { searchParams: SearchParams }) {
  const { business } = await requireBusiness();
  const [{ experiment }, experiments] = await Promise.all([searchParams, listExperiments(business.id)]);
  // ?experiment= only preselects; the action re-checks ownership on save.
  const pre = typeof experiment === "string" && idSchema.safeParse(experiment).success ? experiment : "";
  const preselect = experiments.some((x) => x.id === pre) ? pre : "";

  return (
    <DecisionForm
      action={createDecisionAction}
      submitLabel="Save decision"
      experiments={experiments.map((x) => ({ id: x.id, name: x.name }))}
      initial={{
        decision: "",
        decidedOn: todayIn(business.timezone),
        reason: "",
        expectedResult: "",
        observedResult: "",
        experimentId: preselect,
      }}
    />
  );
}
