"use client";

import { useActionState } from "react";
import { FormField, FormMessage, selectClassName } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { INDUSTRIES } from "@/schemas/business";
import type { FormState } from "@/schemas/form";

export type SettingsValues = {
  name: string;
  industry: string;
  timezone: string;
  returnIntervalFallbackDays: string;
  minVisitsForInterval: string;
};

export function SettingsForm({
  action,
  initial,
  commonZones,
  otherZones,
  canEdit,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial: SettingsValues;
  commonZones: { value: string; label: string }[];
  otherZones: string[];
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const v = (state?.values as SettingsValues | undefined) ?? initial;
  const e = state?.errors;

  return (
    <form action={formAction} className="max-w-2xl space-y-8" noValidate>
      <fieldset disabled={!canEdit} className="space-y-4">
        <legend className="mb-1 text-base font-semibold">Business profile</legend>
        <FormField name="name" label="Business name" errors={e?.name}>
          {(p) => <Input {...p} defaultValue={v.name} maxLength={120} autoComplete="organization" required />}
        </FormField>
        <FormField name="industry" label="Industry" errors={e?.industry}>
          {(p) => (
            <select {...p} defaultValue={v.industry} className={selectClassName}>
              {INDUSTRIES.map((i) => (
                <option key={i.value} value={i.value}>
                  {i.label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField
          name="timezone"
          label="Timezone"
          errors={e?.timezone}
          hint="Used for appointment times, “today”, and date ranges. Changing it changes how existing appointment times are shown; sale and expense dates stay the same."
        >
          {(p) => (
            <select {...p} defaultValue={v.timezone} className={selectClassName}>
              <optgroup label="Common">
                {commonZones.map((z) => (
                  <option key={z.value} value={z.value}>
                    {z.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="All timezones">
                {otherZones.map((z) => (
                  <option key={z} value={z}>
                    {z.replace(/_/g, " ")}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </FormField>
      </fieldset>

      <fieldset disabled={!canEdit} className="space-y-4">
        <legend className="mb-1 text-base font-semibold">Opportunities</legend>
        <p className="text-sm text-muted-foreground">
          How overdue customers are found. Customers with at least the minimum number of visits are compared with their
          own usual gap between visits; customers with fewer visits use the default return window.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            name="minVisitsForInterval"
            label="Minimum visits for a personal pattern"
            errors={e?.minVisitsForInterval}
            hint="2 to 50. Default 3."
          >
            {(p) => <Input {...p} defaultValue={v.minVisitsForInterval} inputMode="numeric" required />}
          </FormField>
          <FormField
            name="returnIntervalFallbackDays"
            label="Default return window (days)"
            errors={e?.returnIntervalFallbackDays}
            hint="1 to 730. Default 45."
          >
            {(p) => <Input {...p} defaultValue={v.returnIntervalFallbackDays} inputMode="numeric" required />}
          </FormField>
        </div>
      </fieldset>

      <FormMessage message={state?.message} />
      {state?.success && !state.message && (
        <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
          {state.success}
        </p>
      )}
      {canEdit ? (
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">Only the business owner can change settings.</p>
      )}
    </form>
  );
}
