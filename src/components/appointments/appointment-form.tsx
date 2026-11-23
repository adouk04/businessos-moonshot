"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage, selectClassName } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/schemas/form";

type Option = { id: string; label: string };

export function AppointmentForm({
  action,
  customers,
  services,
  defaultCustomerId,
  timeZone,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  customers: Option[];
  services: Option[];
  defaultCustomerId?: string;
  timeZone: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-md space-y-4" noValidate>
      <FormField name="customerId" label="Customer" errors={e?.customerId}>
        {(p) => (
          <select {...p} defaultValue={v?.customerId ?? defaultCustomerId ?? ""} className={selectClassName} required>
            <option value="" disabled>
              Select…
            </option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField name="serviceId" label="Service" errors={e?.serviceId} hint="The price is locked in at booking.">
        {(p) => (
          <select {...p} defaultValue={v?.serviceId ?? ""} className={selectClassName} required>
            <option value="" disabled>
              Select…
            </option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        )}
      </FormField>
      <FormField name="startsAt" label="Date and time" errors={e?.startsAt} hint={`Times are in ${timeZone}.`}>
        {(p) => <Input {...p} type="datetime-local" defaultValue={v?.startsAt} required />}
      </FormField>
      <FormField name="notes" label="Notes (optional)" errors={e?.notes}>
        {(p) => <Textarea {...p} defaultValue={v?.notes} maxLength={1000} rows={2} />}
      </FormField>
      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Booking…" : "Book appointment"}
        </Button>
        <Link href="/appointments" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
