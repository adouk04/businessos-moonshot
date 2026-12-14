import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DollarSign, Plus, Receipt, Wallet } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { EmptyState } from "@/components/empty-state";
import { KpiCard } from "@/components/kpi-card";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { RangeFilter } from "@/components/range-filter";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { summarizeLedger } from "@/domain/finance/metrics";
import { resolveRange } from "@/domain/finance/range";
import { formatCalendarDate, todayIn } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { categoryLabel } from "@/schemas/transaction";
import { deleteTransactionAction } from "@/server/actions/transactions";
import { requireBusiness } from "@/server/auth/session";
import { ledgerForRange, listTransactions } from "@/server/db/transactions";

const details = (t: { customer: { name: string } | null; serviceName: string | null; description: string }) =>
  [t.customer?.name, t.serviceName, t.description].filter(Boolean).join(" · ") || "—";

export const metadata: Metadata = { title: "Finances" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function FinancesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Finances"
        description="Record sales and expenses and review your history."
        actions={
          <>
            <Link href="/finances/sales/new" className={buttonVariants()}>
              <Plus className="size-4" aria-hidden /> Record sale
            </Link>
            <Link href="/finances/expenses/new" className={buttonVariants({ variant: "outline" })}>
              <Plus className="size-4" aria-hidden /> Record expense
            </Link>
          </>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <FinancesContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function FinancesContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { business } = await requireBusiness();
  const resolved = resolveRange(
    { range: first(params.range), from: first(params.from), to: first(params.to) },
    todayIn(business.timezone),
  );
  const LIST_LIMIT = 200;
  // Totals come from every row in range; only the table is limited.
  const [rows, ledger] = await Promise.all([
    listTransactions(business.id, resolved.range, { limit: LIST_LIMIT }),
    ledgerForRange(business.id, resolved.range),
  ]);
  const summary = summarizeLedger(ledger.entries, resolved.range);
  const truncated = rows.length >= LIST_LIMIT;

  return (
    <div className="space-y-4">
      <RangeFilter basePath="/finances" resolved={resolved} />
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard label="Revenue" value={formatCents(summary.revenueCents)} icon={DollarSign} hint={`${summary.saleCount} recorded sales`} />
        <KpiCard label="Expenses" value={formatCents(summary.expenseCents)} icon={Receipt} hint={`${summary.expenseCount} recorded expenses`} />
        <KpiCard
          label="Estimated operating surplus"
          value={formatCents(summary.surplusCents)}
          icon={Wallet}
          hint="Revenue minus recorded expenses. Not accounting net profit."
        />
      </div>
      {truncated && (
        <p className="text-sm text-muted-foreground">
          Showing the latest {LIST_LIMIT} entries. Totals include everything in the range.
        </p>
      )}
      {rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Nothing recorded in this period"
          description="Record a sale when a customer pays, and record expenses like rent and supplies, to see your totals."
        />
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden md:table-cell">Details</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="whitespace-nowrap">{formatCalendarDate(t.occurredOn)}</TableCell>
                  <TableCell>
                    <Badge variant={t.kind === "sale" ? "secondary" : "outline"}>
                      {t.kind === "sale" ? "Sale" : categoryLabel(t.category)}
                    </Badge>
                    {/* Phones: details go under the type so amount and actions stay on screen. */}
                    <p className="mt-1 max-w-[12rem] text-xs whitespace-normal text-muted-foreground md:hidden">
                      {details(t)}
                    </p>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{details(t)}</TableCell>
                  <TableCell
                    className={`text-right tabular-nums ${t.kind === "expense" ? "text-muted-foreground" : "font-medium"}`}
                  >
                    {t.kind === "expense" ? "−" : ""}
                    {formatCents(t.amountCents)}
                  </TableCell>
                  <TableCell className="text-right">
                    <ConfirmDelete
                      action={deleteTransactionAction}
                      id={t.id}
                      itemLabel={`${t.kind === "sale" ? "sale" : "expense"} of ${formatCents(t.amountCents)} on ${formatCalendarDate(t.occurredOn)}`}
                      warning="Totals will update. This can't be undone."
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
