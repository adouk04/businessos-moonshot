"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatCents } from "@/lib/money";

export type ChartPoint = { key: string; label: string; revenueCents: number; expenseCents: number };

const SERIES = [
  { dataKey: "revenueCents", name: "Revenue", color: "var(--series-1)" },
  { dataKey: "expenseCents", name: "Expenses", color: "var(--series-2)" },
] as const;

/** Whole-dollar axis ticks, compact for large values ("$1.2k"). */
function axisDollars(cents: number) {
  const dollars = cents / 100; // display only; all math stays in cents
  return dollars >= 1000 ? `$${(dollars / 1000).toFixed(dollars >= 10000 ? 0 : 1)}k` : `$${Math.round(dollars)}`;
}

/**
 * Revenue and expenses per period on ONE axis (same unit). Computed on the
 * server by the domain layer; this component only draws. A table view is
 * always available (identity is never color-alone).
 */
export function RevenueChart({ points, bucket }: { points: ChartPoint[]; bucket: "day" | "month" }) {
  return (
    <div className="space-y-3">
      <ul className="flex gap-4 text-sm text-muted-foreground" aria-label="Legend">
        {SERIES.map((s) => (
          <li key={s.dataKey} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
            {s.name}
          </li>
        ))}
      </ul>
      <div className="h-64 w-full" role="img" aria-label={`Revenue and expenses by ${bucket}. See the table below for values.`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={points} barGap={2} barCategoryGap="20%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
              minTickGap={16}
            />
            <YAxis
              tickFormatter={axisDollars}
              tickLine={false}
              axisLine={false}
              width={48}
              tick={{ fill: "var(--muted-foreground)", fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
                    <p className="mb-1 font-medium">{label}</p>
                    {payload.map((p) => (
                      <p key={String(p.dataKey)} className="flex items-center gap-2 tabular-nums">
                        <span className="size-2 rounded-sm" style={{ background: p.color }} aria-hidden />
                        <span className="text-muted-foreground">{p.name}</span>
                        <span className="ml-auto">{formatCents(Number(p.value))}</span>
                      </p>
                    ))}
                  </div>
                ) : null
              }
            />
            {SERIES.map((s) => (
              <Bar
                key={s.dataKey}
                dataKey={s.dataKey}
                name={s.name}
                fill={s.color}
                radius={[4, 4, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">View as table</summary>
        <table className="mt-2 w-full tabular-nums">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-medium">{bucket === "day" ? "Day" : "Month"}</th>
              <th className="py-1 text-right font-medium">Revenue</th>
              <th className="py-1 text-right font-medium">Expenses</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.key} className="border-t">
                <td className="py-1">{p.label}</td>
                <td className="py-1 text-right">{formatCents(p.revenueCents)}</td>
                <td className="py-1 text-right">{formatCents(p.expenseCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
