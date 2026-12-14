import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FlaskConical, Plus } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { CausationNote } from "@/components/experiments/causation-note";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { STATUS_LABELS } from "@/domain/experiments/lifecycle";
import { formatDateRange } from "@/lib/dates";
import { requireBusiness } from "@/server/auth/session";
import { listExperiments } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Experiments" };

export default function ExperimentsPage() {
  return (
    <>
      <PageHeader
        title="Experiments"
        description="Try one change at a time, write down what you expect, and compare it with what actually happened."
        actions={
          <Link href="/intelligence/experiments/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> New experiment
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <ExperimentsList />
      </Suspense>
    </>
  );
}

async function ExperimentsList() {
  const { business } = await requireBusiness();
  const experiments = await listExperiments(business.id);

  if (experiments.length === 0) {
    return (
      <EmptyState
        icon={FlaskConical}
        title="No experiments yet"
        description="Plan a small change, like a weekday discount or a new service, and record what you expect before you try it."
        action={
          <Link href="/intelligence/experiments/new" className={buttonVariants()}>
            Plan your first experiment
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-3" aria-label="Experiments">
        {experiments.map((x) => (
          <li key={x.id}>
            <Card>
              <CardContent className="space-y-1.5 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/intelligence/experiments/${x.id}`} className="font-medium hover:underline">
                    {x.name}
                  </Link>
                  <Badge variant={x.status === "active" ? "default" : "secondary"}>{STATUS_LABELS[x.status]}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {formatDateRange(x.startDate, x.endDate)}
                  {x.targetMetric && <> · Measuring: {x.targetMetric}</>}
                </p>
                {x.hypothesis && <p className="text-sm">{x.hypothesis}</p>}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
      <CausationNote />
    </div>
  );
}
