import type { Metadata } from "next";
import { Suspense } from "react";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { SimulatorForm, type SimulatorErrors, type SimulatorValues } from "@/components/simulator/simulator-form";
import { SimulatorResults } from "@/components/simulator/simulator-results";
import { simulateScenarios } from "@/domain/simulation/pricing";
import { SIMULATOR_KEYS, simulatorSchema } from "@/schemas/simulation";
import { requireBusiness } from "@/server/auth/session";
import { listServices } from "@/server/db/services";

export const metadata: Metadata = { title: "Decision Simulator" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SimulatorPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Decision Simulator"
        description="Try a price change before you make it. Results are hypothetical: they show what your assumptions imply, not what will happen."
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <SimulatorContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function SimulatorContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { business } = await requireBusiness();
  const services = await listServices(business.id, { activeOnly: true });

  const values: SimulatorValues = {};
  for (const k of SIMULATOR_KEYS) {
    const v = first(params[k]);
    if (v !== undefined) values[k] = v.slice(0, 50);
  }

  // Only validate after the form is submitted (a service link just prefills the price).
  let errors: SimulatorErrors = {};
  let outcome = null;
  if (first(params.run) === "1") {
    const parsed = simulatorSchema.safeParse(
      Object.fromEntries(SIMULATOR_KEYS.map((k) => [k, values[k] ?? ""])),
    );
    if (parsed.success) {
      const input = parsed.data;
      // All math is the pure domain function (src/domain/simulation).
      const results = simulateScenarios(
        {
          currentPriceCents: input.price,
          priceChangeBp: input.change,
          baselineVolume: input.volume,
          variableCostCents: input.cost,
        },
        { pessimistic: input.pessimistic, baseline: input.baseline, optimistic: input.optimistic },
      );
      outcome = { input, results };
    } else {
      errors = parsed.error.flatten().fieldErrors as SimulatorErrors;
    }
  }

  return (
    <div className="space-y-6">
      <SimulatorForm
        values={values}
        errors={errors}
        services={services.map((s) => ({ id: s.id, name: s.name, priceCents: s.priceCents }))}
      />
      {outcome && <SimulatorResults input={outcome.input} results={outcome.results} />}
    </div>
  );
}
