import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Plus, Search, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { ListSkeleton } from "@/components/list-skeleton";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireBusiness } from "@/server/auth/session";
import { listCustomers } from "@/server/db/customers";

export const metadata: Metadata = { title: "Customers" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Customers"
        description="Everyone you serve. Search by name, email, or phone."
        actions={
          <Link href="/customers/new" className={buttonVariants()}>
            <Plus className="size-4" aria-hidden /> New customer
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <CustomersContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function CustomersContent({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = first(params.q).slice(0, 80);
  const includeArchived = first(params.archived) === "1";

  const { business } = await requireBusiness();
  const customers = await listCustomers(business.id, { query, includeArchived });
  const filtered = query !== "" || includeArchived;

  return (
    <div className="space-y-4">
      <Form action="/customers" className="flex flex-col gap-2 sm:flex-row sm:items-center" role="search">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            name="q"
            defaultValue={query}
            placeholder="Search customers"
            aria-label="Search customers"
            className="pl-8"
            maxLength={80}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" name="archived" value="1" defaultChecked={includeArchived} className="size-4" />
          Show archived
        </label>
        <Button type="submit" variant="outline">
          Search
        </Button>
      </Form>

      {customers.length === 0 ? (
        filtered ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No customers match your search.</p>
        ) : (
          <EmptyState
            icon={Users}
            title="No customers yet"
            description="Add customers so you can book appointments, see their history, and spot who hasn't been back."
            action={
              <Link href="/customers/new" className={buttonVariants()}>
                Add your first customer
              </Link>
            }
          />
        )
      ) : (
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Email</TableHead>
                <TableHead>Phone</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {customers.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    <Link href={`/customers/${c.id}`} className="hover:underline">
                      {c.name}
                    </Link>
                    {c.archivedAt && (
                      <Badge variant="outline" className="ml-2">
                        Archived
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground sm:table-cell">{c.email ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{c.phone ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
