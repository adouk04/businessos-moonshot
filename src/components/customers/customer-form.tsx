"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/schemas/form";

type Values = { name: string; email: string; phone: string; notes: string };

export function CustomerForm({
  action,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial?: Values;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values ?? initial;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-md space-y-4" noValidate>
      <FormField name="name" label="Name" errors={e?.name}>
        {(p) => <Input {...p} defaultValue={v?.name} maxLength={160} autoComplete="off" required />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="email" label="Email (optional)" errors={e?.email}>
          {(p) => <Input {...p} defaultValue={v?.email} type="email" autoComplete="off" />}
        </FormField>
        <FormField name="phone" label="Phone (optional)" errors={e?.phone}>
          {(p) => <Input {...p} defaultValue={v?.phone} type="tel" autoComplete="off" />}
        </FormField>
      </div>
      <FormField name="notes" label="Notes (optional)" errors={e?.notes} hint="Preferences, allergies, anything useful.">
        {(p) => <Textarea {...p} defaultValue={v?.notes} maxLength={2000} rows={3} />}
      </FormField>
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
