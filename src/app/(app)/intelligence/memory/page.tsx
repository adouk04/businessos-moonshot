import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookOpen, Plus } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatCalendarDate } from "@/lib/dates";
import { deleteDecisionAction } from "@/server/actions/experiments";
import { requireBusiness } from "@/server/auth/session";
import { listDecisions } from "@/server/db/experiments";

export const metadata: Metadata = { title: "Business Memory" };

export default function MemoryPage() {
  return (
    <>
      <PageHeader
        title="Business Memory"
        description="A log of the decisions you made, why you made them, and what happened, newest first."
        actions={
          <Link href="/intelligence/memory/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> Log a decision
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <DecisionLog />
      </Suspense>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <p className="text-sm">
      <span className="text-muted-foreground">{label}:</span> <span className="whitespace-pre-wrap">{value}</span>
    </p>
  );
}

async function DecisionLog() {
  const { business } = await requireBusiness();
  const decisions = await listDecisions(business.id);

  if (decisions.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No decisions logged yet"
        description="Write down important decisions, like a price change or new hours, so you can look back at what you expected and what happened."
        action={
          <Link href="/intelligence/memory/new" className={buttonVariants()}>
            Log your first decision
          </Link>
        }
      />
    );
  }

  return (
    <ol className="space-y-3" aria-label="Decision log">
      {decisions.map((d) => (
        <li key={d.id}>
          <Card>
            <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs text-muted-foreground">{formatCalendarDate(d.decidedOn)}</p>
                <h2 className="font-medium">{d.decision}</h2>
                <Detail label="Why" value={d.reason} />
                <Detail label="Expected" value={d.expectedResult} />
                <Detail label="Observed" value={d.observedResult || "Not recorded yet"} />
                {d.experiment && (
                  <p className="text-sm">
                    <span className="text-muted-foreground">Experiment:</span>{" "}
                    <Link href={`/intelligence/experiments/${d.experiment.id}`} className="underline underline-offset-2">
                      {d.experiment.name}
                    </Link>
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-start justify-end gap-1">
                <Link
                  href={`/intelligence/memory/${d.id}/edit`}
                  className={buttonVariants({ variant: "ghost", size: "sm" })}
                  aria-label={`Edit decision: ${d.decision}`}
                >
                  Edit
                </Link>
                <ConfirmDelete action={deleteDecisionAction} id={d.id} itemLabel={`decision: ${d.decision}`} />
              </div>
            </CardContent>
          </Card>
        </li>
      ))}
    </ol>
  );
}
