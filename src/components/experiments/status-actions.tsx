"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { STATUS_LABELS, type ExperimentStatus } from "@/domain/experiments/lifecycle";
import type { FormState } from "@/schemas/form";

const BUTTON_LABEL: Partial<Record<ExperimentStatus, string>> = {
  active: "Start experiment",
  completed: "Mark completed",
  cancelled: "Cancel experiment",
};

/** One button per allowed next status; the server re-checks every rule. */
export function ExperimentStatusActions({
  action,
  id,
  next,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  id: string;
  next: readonly ExperimentStatus[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  if (next.length === 0) return null;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {next.map((to) => (
          <Button
            key={to}
            type="submit"
            name="status"
            value={to}
            size="sm"
            variant={to === "cancelled" ? "outline" : "default"}
            disabled={pending}
          >
            {BUTTON_LABEL[to] ?? STATUS_LABELS[to]}
          </Button>
        ))}
      </div>
      {state?.message && (
        <p role="alert" className="text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
