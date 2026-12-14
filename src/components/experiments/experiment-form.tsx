"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { EXPERIMENT_FIELDS } from "@/schemas/experiment";
import type { FormState } from "@/schemas/form";

export type ExperimentValues = Record<(typeof EXPERIMENT_FIELDS)[number], string>;

export function ExperimentForm({
  action,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial?: Partial<ExperimentValues>;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v: Partial<ExperimentValues> | undefined = state?.values ?? initial;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-2xl space-y-6" noValidate>
      <fieldset className="space-y-4">
        <legend className="mb-2 text-base font-semibold">The plan</legend>
        <FormField name="name" label="Experiment name" errors={e?.name} hint="e.g. Tuesday afternoon discount">
          {(p) => <Input {...p} defaultValue={v?.name} maxLength={160} autoComplete="off" required />}
        </FormField>
        <FormField
          name="hypothesis"
          label="Hypothesis (optional)"
          errors={e?.hypothesis}
          hint="What you think will happen and why."
        >
          {(p) => <Textarea {...p} defaultValue={v?.hypothesis} maxLength={1000} rows={2} />}
        </FormField>
        <FormField name="proposedAction" label="What you will change (optional)" errors={e?.proposedAction}>
          {(p) => <Textarea {...p} defaultValue={v?.proposedAction} maxLength={1000} rows={2} />}
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField name="startDate" label="Start date (optional)" errors={e?.startDate}>
            {(p) => <Input {...p} defaultValue={v?.startDate} type="date" />}
          </FormField>
          <FormField name="endDate" label="End date (optional)" errors={e?.endDate}>
            {(p) => <Input {...p} defaultValue={v?.endDate} type="date" />}
          </FormField>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-2 text-base font-semibold">How you will measure it</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="targetMetric"
            label="Target metric (optional)"
            errors={e?.targetMetric}
            hint="e.g. Tuesday bookings per week"
          >
            {(p) => <Input {...p} defaultValue={v?.targetMetric} maxLength={160} autoComplete="off" />}
          </FormField>
          <FormField
            name="baselineValue"
            label="Baseline (optional)"
            errors={e?.baselineValue}
            hint="Where it is today, e.g. 8 per week"
          >
            {(p) => <Input {...p} defaultValue={v?.baselineValue} maxLength={160} autoComplete="off" />}
          </FormField>
        </div>
        <FormField name="expectedOutcome" label="Expected outcome (optional)" errors={e?.expectedOutcome}>
          {(p) => <Textarea {...p} defaultValue={v?.expectedOutcome} maxLength={1000} rows={2} />}
        </FormField>
        <FormField
          name="actualOutcome"
          label="Actual outcome"
          errors={e?.actualOutcome}
          hint="Fill this in when the experiment ends. It's needed to mark it completed."
        >
          {(p) => <Textarea {...p} defaultValue={v?.actualOutcome} maxLength={1000} rows={2} />}
        </FormField>
        <FormField name="notes" label="Notes (optional)" errors={e?.notes}>
          {(p) => <Textarea {...p} defaultValue={v?.notes} maxLength={2000} rows={3} />}
        </FormField>
      </fieldset>

      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href={cancelHref} className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
