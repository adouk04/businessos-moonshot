import "server-only";
import type { AppointmentStatus } from "@/domain/appointments/status";
import type { DateRange, LedgerEntry, ServiceSale } from "@/domain/finance/metrics";
import { createClient } from "@/lib/supabase/server";

/**
 * Data access for the sales/expenses ledger. Every function takes the
 * businessId resolved by requireBusiness(); RLS enforces it again.
 */

export type TransactionListItem = {
  id: string;
  kind: "sale" | "expense";
  amountCents: number;
  occurredOn: string;
  category: string | null;
  description: string;
  customer: { id: string; name: string } | null;
  serviceName: string | null;
};

function fail(op: string, error: { code?: string }): never {
  console.error(`transactions.${op} failed`, error.code);
  throw new Error("Something went wrong loading your finances.");
}

type Embedded = {
  customers: { id: string; name: string } | null;
  appointments: { services: { id: string; name: string } | null } | null;
};
const embedded = (row: unknown) => row as Embedded;

/** Transactions in range (or the latest overall when `range` is null), newest first. */
export async function listTransactions(
  businessId: string,
  range: DateRange | null,
  opts: { limit?: number } = {},
): Promise<TransactionListItem[]> {
  const supabase = await createClient();
  let q = supabase
    .from("transactions")
    .select(
      "id, kind, amount_cents, occurred_on, category, description, customers ( id, name ), appointments ( services ( id, name ) )",
    )
    .eq("business_id", businessId);
  if (range) q = q.gte("occurred_on", range.from).lte("occurred_on", range.to);
  const { data, error } = await q
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 500);
  if (error) fail("list", error);
  return data.map((t) => {
    const e = embedded(t);
    return {
      id: t.id as string,
      kind: t.kind as "sale" | "expense",
      amountCents: Number(t.amount_cents),
      occurredOn: t.occurred_on as string,
      category: (t.category as string | null) ?? null,
      description: t.description as string,
      customer: e.customers,
      serviceName: e.appointments?.services?.name ?? null,
    };
  });
}

/** Supabase's API caps each response (1000 rows by default), so read in pages. */
const PAGE_SIZE = 1000;

/**
 * Every ledger row in range, shaped for the pure finance functions. Totals
 * must include every row, so this pages until the range is exhausted
 * (small-business volumes; see ARCHITECTURE §3 for the SQL-aggregate path).
 */
export async function ledgerForRange(
  businessId: string,
  range: DateRange,
): Promise<{ entries: LedgerEntry[]; serviceSales: ServiceSale[] }> {
  const supabase = await createClient();
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("transactions")
      .select("kind, amount_cents, occurred_on, appointments ( services ( id, name ) )")
      .eq("business_id", businessId)
      .gte("occurred_on", range.from)
      .lte("occurred_on", range.to)
      .order("id") // stable order so pages don't overlap or skip
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) fail("ledger", error);
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  const entries: LedgerEntry[] = [];
  const serviceSales: ServiceSale[] = [];
  for (const t of rows) {
    const entry = {
      kind: t.kind as "sale" | "expense",
      amountCents: Number(t.amount_cents),
      occurredOn: t.occurred_on as string,
    };
    entries.push(entry);
    if (entry.kind === "sale") {
      serviceSales.push({ ...entry, service: embedded(t).appointments?.services ?? null });
    }
  }
  return { entries, serviceSales };
}

export type InsertResult = { ok: true } | { ok: false; code: string | undefined };

export async function insertTransaction(
  businessId: string,
  row: {
    kind: "sale" | "expense";
    amountCents: number;
    occurredOn: string;
    description: string;
    category?: string | null;
    appointmentId?: string | null;
    customerId?: string | null;
  },
): Promise<InsertResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("transactions").insert({
    business_id: businessId,
    kind: row.kind,
    amount_cents: row.amountCents,
    occurred_on: row.occurredOn,
    description: row.description,
    category: row.category ?? null,
    appointment_id: row.appointmentId ?? null,
    customer_id: row.customerId ?? null,
  });
  if (!error) return { ok: true };
  console.error("transactions.insert failed", error.code);
  return { ok: false, code: error.code };
}

export type AppointmentForSale = {
  id: string;
  status: AppointmentStatus;
  startsAt: string;
  priceCents: number;
  customer: { id: string; name: string };
  serviceName: string;
  hasSale: boolean;
};

export async function getAppointmentForSale(businessId: string, id: string): Promise<AppointmentForSale | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("id, status, starts_at, price_cents, customers ( id, name ), services ( name ), transactions ( id, kind )")
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("appointmentForSale", error);
  if (!data) return null;
  const customer = data.customers as unknown as { id: string; name: string } | null;
  const service = data.services as unknown as { name: string } | null;
  const txns = (data.transactions as unknown as { kind: string }[] | null) ?? [];
  if (!customer) return null;
  return {
    id: data.id as string,
    status: data.status as AppointmentStatus,
    startsAt: data.starts_at as string,
    priceCents: Number(data.price_cents),
    customer,
    serviceName: service?.name ?? "—",
    hasSale: txns.some((t) => t.kind === "sale"),
  };
}

/** Deletes one ledger row. Returns its customer (for revalidation), or null when nothing matched. */
export async function deleteTransaction(businessId: string, id: string): Promise<{ customerId: string | null } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("business_id", businessId)
    .eq("id", id)
    .select("customer_id");
  if (error) fail("delete", error);
  const row = (data ?? [])[0] as { customer_id: string | null } | undefined;
  return row ? { customerId: row.customer_id } : null;
}
