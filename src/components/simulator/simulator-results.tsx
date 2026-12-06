import { Fragment } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { type PricingResult, type Scenario, SCENARIOS } from "@/domain/simulation/pricing";
import { formatCents } from "@/lib/money";
import { formatBp } from "@/lib/percent";
import type { SimulatorInput } from "@/schemas/simulation";

const SCENARIO_LABEL: Record<Scenario, string> = {
  pessimistic: "Pessimistic",
  baseline: "Expected",
  optimistic: "Optimistic",
};

const cellClass = "px-1 text-right text-xs tabular-nums sm:px-2 sm:text-sm";
const volumeFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const signedCents = (c: number) => (c > 0 ? `+${formatCents(c)}` : c < 0 ? `−${formatCents(-c)}` : formatCents(0));

/** Results of the pure simulation (src/domain/simulation). Display only; no math here. */
export function SimulatorResults({ input, results }: { input: SimulatorInput; results: Record<Scenario, PricingResult> }) {
  const today = results.baseline; // "today" columns are identical across scenarios
  const hasCost = today.hasCost;
  const contributionLabel = hasCost ? "Contribution" : null;
  const be = today.breakEven; // depends only on price and cost, so the same for every scenario

  const rows: { label: string; today: string; cell: (r: PricingResult) => string }[] = [
    { label: "Price", today: formatCents(input.price), cell: (r) => formatCents(r.newPriceCents) },
    { label: "Appointments per month", today: volumeFmt.format(input.volume), cell: (r) => volumeFmt.format(r.projectedVolume) },
    { label: "Revenue per month", today: formatCents(today.currentRevenueCents), cell: (r) => formatCents(r.projectedRevenueCents) },
    { label: "Change in revenue", today: "—", cell: (r) => signedCents(r.revenueChangeCents) },
  ];
  if (contributionLabel) {
    rows.push(
      { label: contributionLabel, today: formatCents(today.currentContributionCents), cell: (r) => formatCents(r.projectedContributionCents) },
      { label: "Change in contribution", today: "—", cell: (r) => signedCents(r.contributionChangeCents) },
    );
  }

  const keepWhat = hasCost ? "today's contribution" : "today's revenue";
  let breakEvenText: string;
  if (be.kind === "undefined") {
    breakEvenText = hasCost
      ? "At the new price each appointment doesn't cover its variable cost, so no number of appointments makes up for it."
      : "At the new price of $0.00 no number of appointments brings in revenue.";
  } else if (be.kind === "any") {
    breakEvenText = `Today's contribution is zero or negative, so any number of appointments at the new price matches or beats it.`;
  } else {
    const change = be.breakEvenDemandChangeBp;
    breakEvenText =
      `To keep ${keepWhat} you need at least ${be.minAppointments} appointments per month at the new price` +
      (change < 0
        ? `: you could lose up to ${formatBp(-change, { signed: false })} of appointments.`
        : change > 0
          ? `: ${formatBp(change, { signed: false })} more than today.`
          : ", the same as today.");
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>Results</CardTitle>
        <Badge variant="outline">Hypothetical</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          What your assumptions imply, not a forecast. Assumptions: price {formatBp(input.change)}, demand{" "}
          {SCENARIOS.map((s) => `${formatBp(input[s])} (${SCENARIO_LABEL[s].toLowerCase()})`).join(", ")}
          {input.cost === null ? ", variable cost unknown." : `, variable cost ${formatCents(input.cost)} per appointment.`}
        </p>
        <div className="overflow-x-auto">
          <Table aria-label="Simulation results">
            <TableHeader>
              <TableRow>
                <TableHead className="hidden sm:table-cell">
                  <span className="sr-only">Measure</span>
                </TableHead>
                <TableHead className="px-1 text-right text-xs sm:px-2 sm:text-sm">Today</TableHead>
                {SCENARIOS.map((s) => (
                  <TableHead key={s} className="px-1 text-right text-xs sm:px-2 sm:text-sm">
                    {SCENARIO_LABEL[s]}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <Fragment key={row.label}>
                  {/* Phones: the measure name gets its own line so four values fit. Hidden from
                      assistive tech; the data row carries the name (row header on wider screens). */}
                  <TableRow aria-hidden className="border-b-0 hover:bg-transparent sm:hidden">
                    <TableCell colSpan={4} className="px-1 pt-3 pb-0 text-xs text-muted-foreground">
                      {row.label}
                    </TableCell>
                  </TableRow>
                  <TableRow>
                    <TableHead scope="row" className="hidden font-normal text-muted-foreground sm:table-cell">
                      {row.label}
                    </TableHead>
                    <TableCell className={cellClass}>
                      <span className="sr-only sm:hidden">{row.label}: </span>
                      {row.today}
                    </TableCell>
                    {SCENARIOS.map((s) => (
                      <TableCell key={s} className={cellClass}>
                        {row.cell(results[s])}
                      </TableCell>
                    ))}
                  </TableRow>
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="rounded-lg bg-muted/60 p-4 text-sm">
          <p className="font-medium">Break-even</p>
          <p data-testid="break-even">{breakEvenText}</p>
        </div>
        {hasCost && (
          <p className="text-xs text-muted-foreground">Contribution is revenue minus the variable cost of each appointment.</p>
        )}
        {!hasCost && (
          <p className="text-xs text-muted-foreground">
            Add a variable cost to see contribution, which is closer to what you keep than revenue.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
