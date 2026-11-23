import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { StatusBadge } from "@/components/appointments/status-badge";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCalendarDate, formatDateTime } from "@/lib/dates";
import { formatCents } from "@/lib/money";
import { idSchema } from "@/schemas/common";
import { setCustomerArchivedAction } from "@/server/actions/customers";
import { requireBusiness } from "@/server/auth/session";
import { getCustomer, getCustomerHistory } from "@/server/db/customers";

export const metadata: Metadata = { title: "Customer" };

type Params = Promise<{ id: string }>;

export default function CustomerPage({ params }: { params: Params }) {
  return (
    <>
      <Link href="/customers" className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-2 w-fit" })}>
        <ArrowLeft className="size-4" aria-hidden /> Customers
      </Link>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <CustomerProfile params={params} />
      </Suspense>
    </>
  );
}

async function CustomerProfile({ params }: { params: Params }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const { business } = await requireBusiness();
  const [customer, history] = await Promise.all([getCustomer(business.id, id), getCustomerHistory(business.id, id)]);
  if (!customer) notFound();
  const archived = customer.archivedAt !== null;

  return (
    <>
      <PageHeader
        title={customer.name}
        description={archived ? "Archived: hidden from lists and booking. History is kept." : undefined}
        actions={
          <>
            {!archived && (
              <Link href={`/appointments/new?customer=${customer.id}`} className={buttonVariants()}>
                Book appointment
              </Link>
            )}
            <Link href={`/customers/${customer.id}/edit`} className={buttonVariants({ variant: "outline" })}>
              Edit
            </Link>
            <form action={setCustomerArchivedAction}>
              <input type="hidden" name="id" value={customer.id} />
              <input type="hidden" name="archived" value={String(!archived)} />
              <Button type="submit" variant="ghost">
                {archived ? "Unarchive" : "Archive"}
              </Button>
            </form>
          </>
        }
      />

      <Card>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <Detail label="Email" value={customer.email} />
          <Detail label="Phone" value={customer.phone} />
          <Detail label="Status" value={archived ? <Badge variant="outline">Archived</Badge> : "Active"} />
          {customer.notes && (
            <div className="sm:col-span-3">
              <Detail label="Notes" value={<span className="whitespace-pre-wrap">{customer.notes}</span>} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Appointments</CardTitle>
        </CardHeader>
        <CardContent>
          {history.appointments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No appointments yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Service</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.appointments.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{formatDateTime(a.startsAt, business.timezone)}</TableCell>
                    <TableCell>{a.serviceName}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCents(a.priceCents)}</TableCell>
                    <TableCell>
                      <StatusBadge status={a.status} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Sales</CardTitle>
        </CardHeader>
        <CardContent>
          {history.sales.length === 0 ? (
            <p className="text-sm text-muted-foreground">No sales recorded yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.sales.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{formatCalendarDate(s.occurredOn)}</TableCell>
                    <TableCell className="text-muted-foreground">{s.description || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatCents(s.amountCents)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <div>{value ?? "—"}</div>
    </div>
  );
}
