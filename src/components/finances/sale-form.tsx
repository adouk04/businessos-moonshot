"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormField, FormMessage, selectClassName } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormState } from "@/schemas/form";

type Defaults = { amountCents: string; occurredOn: string };

/**
 * With `appointment`, the sale is linked to it (customer comes from the
 * appointment). Without, the owner may optionally pick a customer.
 */
export function SaleForm({
  action,
  defaults,
  appointment,
  customers,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults: Defaults;
  appointment?: { id: string; completed: boolean; statusLabel: string };
  customers?: { id: string; label: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = state?.values;
  const e = state?.errors;
  const needsConfirm = appointment && !appointment.completed;

  return (
    <form action={formAction} className="max-w-md space-y-4" noValidate>
      {appointment && <input type="hidden" name="appointmentId" value={appointment.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField name="amountCents" label="Amount ($)" errors={e?.amountCents}>
          {(p) => <Input {...p} defaultValue={v?.amountCents ?? defaults.amountCents} inputMode="decimal" required />}
        </FormField>
        <FormField name="occurredOn" label="Date paid" errors={e?.occurredOn}>
          {(p) => <Input {...p} type="date" defaultValue={v?.occurredOn ?? defaults.occurredOn} required />}
        </FormField>
      </div>
      {!appointment && customers && (
        <FormField name="customerId" label="Customer (optional)" errors={e?.customerId}>
          {(p) => (
            <select {...p} defaultValue={v?.customerId ?? ""} className={selectClassName}>
              <option value="">No customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
      )}
      <FormField name="description" label="Description (optional)" errors={e?.description} hint="e.g. cash, card, tip included">
        {(p) => <Input {...p} defaultValue={v?.description} maxLength={300} />}
      </FormField>
      {(needsConfirm || e?.confirmIncomplete) && (
        <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              name="confirmIncomplete"
              className="mt-0.5 size-4"
              defaultChecked={v?.confirmIncomplete === "on"}
              aria-describedby="confirm-help"
            />
            <span id="confirm-help">
              This appointment is {appointment?.statusLabel.toLowerCase() ?? "not completed"}. Record the payment anyway
              (for example, a deposit or late-cancellation fee).
            </span>
          </label>
          {e?.confirmIncomplete && <p className="text-destructive">{e.confirmIncomplete[0]}</p>}
        </div>
      )}
      <FormMessage message={state?.message} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Record sale"}
        </Button>
        <Link href="/finances" className={buttonVariants({ variant: "ghost" })}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
