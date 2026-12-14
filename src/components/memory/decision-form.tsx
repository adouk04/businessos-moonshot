"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage, selectClassName } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { DECISION_FIELDS } from "@/schemas/experiment";
import type { FormState } from "@/schemas/form";

export type DecisionValues = Record<(typeof DECISION_FIELDS)[number], string>;

export function DecisionForm({
  action,
  initial,
  experiments,
  submitLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial: DecisionValues;
  experiments: { id: string; name: string }[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v: DecisionValues = (state?.values as DecisionValues | undefined) ?? initial;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-2xl space-y-4" noValidate>
      <FormField name="decision" label="Decision" errors={e?.decision} hint="e.g. Raise the standard haircut to $40">
        {(p) => <Input {...p} defaultValue={v.decision} maxLength={300} autoComplete="off" required />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="decidedOn" label="Date decided" errors={e?.decidedOn}>
          {(p) => <Input {...p} defaultValue={v.decidedOn} type="date" required />}
        </FormField>
        <FormField
          name="experimentId"
          label="Linked experiment (optional)"
          errors={e?.experimentId}
          hint={experiments.length === 0 ? "You have no experiments yet." : undefined}
        >
          {(p) => (
            <select {...p} defaultValue={v.experimentId} className={selectClassName}>
              <option value="">None</option>
              {experiments.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>
      <FormField name="reason" label="Why (optional)" errors={e?.reason}>
        {(p) => <Textarea {...p} defaultValue={v.reason} maxLength={1000} rows={2} />}
      </FormField>
      <FormField name="expectedResult" label="Expected result (optional)" errors={e?.expectedResult}>
        {(p) => <Textarea {...p} defaultValue={v.expectedResult} maxLength={1000} rows={2} />}
      </FormField>
      <FormField
        name="observedResult"
        label="Observed result (optional)"
        errors={e?.observedResult}
        hint="Come back and fill this in once you can see what happened."
      >
        {(p) => <Textarea {...p} defaultValue={v.observedResult} maxLength={1000} rows={2} />}
      </FormField>
      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href="/intelligence/memory" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
