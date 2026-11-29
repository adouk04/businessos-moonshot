"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage, selectClassName } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/schemas/form";
import { EXPENSE_CATEGORIES } from "@/schemas/transaction";

export function ExpenseForm({
  action,
  defaultDate,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaultDate: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-md space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="amountCents" label="Amount ($)" errors={e?.amountCents}>
          {(p) => <Input {...p} defaultValue={v?.amountCents} inputMode="decimal" required />}
        </FormField>
        <FormField name="occurredOn" label="Date" errors={e?.occurredOn}>
          {(p) => <Input {...p} type="date" defaultValue={v?.occurredOn ?? defaultDate} required />}
        </FormField>
      </div>
      <FormField name="category" label="Category" errors={e?.category}>
        {(p) => (
          <select {...p} defaultValue={v?.category ?? ""} className={selectClassName} required>
            <option value="" disabled>
              Select…
            </option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField name="description" label="Description (optional)" errors={e?.description}>
        {(p) => <Input {...p} defaultValue={v?.description} maxLength={300} />}
      </FormField>
      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record expense"}
        </Button>
        <Link href="/finances" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
