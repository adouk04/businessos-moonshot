import Form from "next/form";
import Link from "next/link";
import { FormField } from "@/components/form-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { centsToDollarInput, formatCents } from "@/lib/money";
import type { SIMULATOR_KEYS } from "@/schemas/simulation";

type Key = (typeof SIMULATOR_KEYS)[number];
export type SimulatorValues = Partial<Record<Key, string>>;
export type SimulatorErrors = Partial<Record<Key, string[]>>;

/** Default scenario assumptions, shown in the form and editable. Never used silently. */
export const DEFAULT_DEMAND = { pessimistic: "-15", baseline: "-5", optimistic: "0" } as const;

/**
 * GET form: inputs live in the URL, so a scenario can be bookmarked or shared
 * and nothing is stored. Server-rendered; no client JavaScript required.
 */
export function SimulatorForm({
  values,
  errors,
  services,
}: {
  values: SimulatorValues;
  errors: SimulatorErrors;
  services: { id: string; name: string; priceCents: number }[];
}) {
  const v = (k: Key) => values[k] ?? (k in DEFAULT_DEMAND ? DEFAULT_DEMAND[k as keyof typeof DEFAULT_DEMAND] : "");
  const field = (k: Key, label: string, hint: string, extra: { inputMode: "decimal" | "numeric"; placeholder: string }) => (
    <FormField name={k} label={label} errors={errors[k]} hint={hint}>
      {(p) => <Input {...p} defaultValue={v(k)} autoComplete="off" {...extra} />}
    </FormField>
  );

  return (
    <Card>
      <CardContent className="space-y-5 p-5">
        {services.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Start from one of your services:</p>
            <div className="flex flex-wrap gap-1.5">
              {services.map((s) => (
                <Link
                  key={s.id}
                  href={`/intelligence/simulator?price=${centsToDollarInput(s.priceCents)}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  {s.name} ({formatCents(s.priceCents)})
                </Link>
              ))}
            </div>
          </div>
        )}
        <Form action="/intelligence/simulator" className="space-y-5">
          <input type="hidden" name="run" value="1" />
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-medium">Price and volume</legend>
            {field("price", "Current price ($)", "What you charge today per appointment.", { inputMode: "decimal", placeholder: "50" })}
            {field("change", "Price change (%)", "For example 10 for a 10% increase, -5 for a cut.", { inputMode: "decimal", placeholder: "10" })}
            {field("volume", "Appointments per month", "How many you do today at the current price.", { inputMode: "numeric", placeholder: "80" })}
            {field("cost", "Variable cost per appointment ($, optional)", "Supplies or commission per appointment. Leave blank if unknown.", { inputMode: "decimal", placeholder: "12" })}
          </fieldset>
          <fieldset className="grid gap-4 sm:grid-cols-3">
            <legend className="mb-1 text-sm font-medium">How demand might change (%)</legend>
            <p className="text-xs text-muted-foreground sm:col-span-3">
              Your assumptions about how many appointments you&apos;d keep after the change. These are guesses, so try a
              range.
            </p>
            {field("pessimistic", "Pessimistic", "Worst case.", { inputMode: "decimal", placeholder: "-15" })}
            {field("baseline", "Expected", "Most likely.", { inputMode: "decimal", placeholder: "-5" })}
            {field("optimistic", "Optimistic", "Best case.", { inputMode: "decimal", placeholder: "0" })}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <Button type="submit">Run simulation</Button>
            <Link href="/intelligence/simulator" className={buttonVariants({ variant: "ghost" })}>
              Reset
            </Link>
          </div>
        </Form>
      </CardContent>
    </Card>
  );
}
