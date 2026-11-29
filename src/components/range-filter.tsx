import Form from "next/form";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RANGE_PRESETS, type ResolvedRange } from "@/domain/finance/range";
import { formatCalendarDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

/** Preset links plus a custom from/to form; state lives in the URL. */
export function RangeFilter({ basePath, resolved }: { basePath: string; resolved: ResolvedRange }) {
  const { range, preset, error } = resolved;
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Date range" className="flex flex-wrap gap-1">
          {RANGE_PRESETS.map((p) => (
            <Link
              key={p.value}
              href={p.value === "month" ? basePath : `${basePath}?range=${p.value}`}
              aria-current={preset === p.value ? "page" : undefined}
              className={buttonVariants({ variant: preset === p.value ? "secondary" : "ghost", size: "sm" })}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <Form action={basePath} className="flex flex-wrap items-center gap-2">
          <Input type="date" name="from" defaultValue={range.from} aria-label="Start date" className="w-auto" />
          <span className="text-sm text-muted-foreground">to</span>
          <Input type="date" name="to" defaultValue={range.to} aria-label="End date" className="w-auto" />
          <Button type="submit" variant={preset === "custom" ? "secondary" : "outline"} size="sm">
            Apply
          </Button>
        </Form>
      </div>
      <p className={cn("text-sm", error ? "text-destructive" : "text-muted-foreground")} role={error ? "alert" : undefined}>
        {error ? `${error} Showing this month instead.` : null} {formatCalendarDate(range.from)} –{" "}
        {formatCalendarDate(range.to)}
      </p>
    </div>
  );
}
