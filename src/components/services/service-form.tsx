"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/schemas/form";

type Values = { name: string; priceCents: string; durationMinutes: string };

export function ServiceForm({
  action,
  initial,
  submitLabel,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial?: Values;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-md space-y-4" noValidate>
      <FormField name="name" label="Service name" errors={e?.name}>
        {(p) => <Input {...p} defaultValue={v?.name} maxLength={160} required />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="priceCents" label="Price ($)" errors={e?.priceCents} hint="e.g. 45 or 45.50">
          {(p) => <Input {...p} defaultValue={v?.priceCents} inputMode="decimal" required />}
        </FormField>
        <FormField name="durationMinutes" label="Duration (minutes)" errors={e?.durationMinutes}>
          {(p) => (
            <Input {...p} defaultValue={v?.durationMinutes} type="number" min={1} max={1440} step={1} required />
          )}
        </FormField>
      </div>
      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Link href="/services" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
