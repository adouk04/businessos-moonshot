import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CausationNote } from "@/components/experiments/causation-note";
import { ExperimentStatusActions } from "@/components/experiments/status-actions";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { allowedTransitions, STATUS_LABELS } from "@/domain/experiments/lifecycle";
import { formatCalendarDate, formatDateRange } from "@/lib/dates";
import { idSchema } from "@/schemas/common";
import { setExperimentStatusAction } from "@/server/actions/experiments";
import { requireBusiness } from "@/server/auth/session";
import { getExperiment, listDecisions } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Experiment" };

export default function ExperimentPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <PageHeader title="Experiment" description="The plan, what you expected, and what actually happened." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <ExperimentDetail params={params} />
      </Suspense>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-sm whitespace-pre-wrap">{value || "—"}</dd>
    </div>
  );
}

async function ExperimentDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const [x, decisions] = await Promise.all([
    getExperiment(business.id, id),
    listDecisions(business.id, { experimentId: id }),
  ]);
  if (!x) notFound();

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold">{x.name}</h2>
                <Badge variant={x.status === "active" ? "default" : "secondary"}>{STATUS_LABELS[x.status]}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{formatDateRange(x.startDate, x.endDate)}</p>
            </div>
            <Link
              href={`/intelligence/experiments/${x.id}/edit`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Edit
            </Link>
          </div>
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Hypothesis" value={x.hypothesis} />
            <Field label="What you will change" value={x.proposedAction} />
            <Field label="Target metric" value={x.targetMetric} />
            <Field label="Baseline" value={x.baselineValue} />
          </dl>
          <ExperimentStatusActions action={setExperimentStatusAction} id={x.id} next={allowedTransitions(x.status)} />
        </CardContent>
      </Card>

      <section aria-labelledby="compare-heading" className="space-y-3">
        <h2 id="compare-heading" className="text-base font-semibold">
          Expected vs actual
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardContent className="space-y-1 p-5" data-testid="expected-outcome">
              <h3 className="text-sm font-medium text-muted-foreground">Expected</h3>
              <p className="text-sm whitespace-pre-wrap">{x.expectedOutcome || "—"}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-1 p-5" data-testid="actual-outcome">
              <h3 className="text-sm font-medium text-muted-foreground">Actual</h3>
              <p className="text-sm whitespace-pre-wrap">
                {x.actualOutcome || (x.status === "cancelled" ? "—" : "Not recorded yet. Add it when the experiment ends.")}
              </p>
            </CardContent>
          </Card>
        </div>
        <CausationNote />
      </section>

      {x.notes && (
        <Card>
          <CardContent className="space-y-1 p-5">
            <h2 className="text-base font-semibold">Notes</h2>
            <p className="text-sm whitespace-pre-wrap">{x.notes}</p>
          </CardContent>
        </Card>
      )}

      <section aria-labelledby="decisions-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="decisions-heading" className="text-base font-semibold">
            Decisions from this experiment
          </h2>
          <Link
            href={`/intelligence/memory/new?experiment=${x.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Log a decision
          </Link>
        </div>
        {decisions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No decisions linked to this experiment yet.</p>
        ) : (
          <ul className="space-y-2">
            {decisions.map((d) => (
              <li key={d.id} className="text-sm">
                <span className="text-muted-foreground">{formatCalendarDate(d.decidedOn)}:</span> {d.decision}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
