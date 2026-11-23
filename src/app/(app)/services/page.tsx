import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Tags } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCents } from "@/lib/money";
import { setServiceActiveAction } from "@/server/actions/services";
import { requireBusiness } from "@/server/auth/session";
import { listServices } from "@/server/db/services";

export const metadata: Metadata = { title: "Services" };

// Static shell (header) renders instantly; the data streams in behind Suspense.
export default function ServicesPage() {
  return (
    <>
      <PageHeader
        title="Services"
        description="What you offer, what it costs, and how long it takes. Inactive services can't be booked, but their history is kept."
        actions={
          <Link href="/services/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> New service
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <ServicesList />
      </Suspense>
    </>
  );
}

async function ServicesList() {
  const { business } = await requireBusiness();
  const services = await listServices(business.id);

  return services.length === 0 ? (
    <EmptyState
      icon={Tags}
      title="No services yet"
      description="Add the services you offer so you can book appointments and see which ones earn the most."
      action={
        <Link href="/services/new" className={buttonVariants()}>
          Add your first service
        </Link>
      }
    />
  ) : (
    <Card className="py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Service</TableHead>
            <TableHead className="text-right">Price</TableHead>
            <TableHead className="text-right">Duration</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {services.map((s) => (
            <TableRow key={s.id} className={s.isActive ? undefined : "text-muted-foreground"}>
              <TableCell className="font-medium">{s.name}</TableCell>
              <TableCell className="text-right tabular-nums">{formatCents(s.priceCents)}</TableCell>
              <TableCell className="text-right tabular-nums">{s.durationMinutes} min</TableCell>
              <TableCell>
                <Badge variant={s.isActive ? "secondary" : "outline"}>{s.isActive ? "Active" : "Inactive"}</Badge>
              </TableCell>
              <TableCell className="text-right">
                <div className="flex justify-end gap-1">
                  <Link
                    href={`/services/${s.id}/edit`}
                    className={buttonVariants({ variant: "ghost", size: "sm" })}
                    aria-label={`Edit ${s.name}`}
                  >
                    Edit
                  </Link>
                  <form action={setServiceActiveAction}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="active" value={String(!s.isActive)} />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="sm"
                      aria-label={`${s.isActive ? "Deactivate" : "Activate"} ${s.name}`}
                        >
                          {s.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </form>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
  );
}
