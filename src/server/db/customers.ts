import "server-only";
import type { AppointmentStatus } from "@/domain/appointments/status";
import { createClient } from "@/lib/supabase/server";
import { toSearchTerm } from "@/lib/search";
import type { CustomerInput } from "@/schemas/customer";

/**
 * Data access for customers. Every function takes the businessId resolved by
 * requireBusiness() and filters on it; RLS enforces the same rule in Postgres.
 */

export type Customer = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string;
  archivedAt: string | null;
  createdAt: string;
};

type Row = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string;
  archived_at: string | null;
  created_at: string;
};
const COLUMNS = "id, name, email, phone, notes, archived_at, created_at";

const toCustomer = (r: Row): Customer => ({
  id: r.id,
  name: r.name,
  email: r.email,
  phone: r.phone,
  notes: r.notes,
  archivedAt: r.archived_at,
  createdAt: r.created_at,
});

function fail(op: string, error: { code?: string }): never {
  console.error(`customers.${op} failed`, error.code);
  throw new Error("Something went wrong loading your customers.");
}

/** Case-insensitive search on name, email and phone (PRD M2). */
export async function listCustomers(
  businessId: string,
  opts: { query?: string | null; includeArchived?: boolean; limit?: number } = {},
) {
  const supabase = await createClient();
  let q = supabase.from("customers").select(COLUMNS).eq("business_id", businessId);
  if (!opts.includeArchived) q = q.is("archived_at", null);
  const term = toSearchTerm(opts.query);
  if (term) q = q.or(`name.ilike.*${term}*,email.ilike.*${term}*,phone.ilike.*${term}*`);
  const { data, error } = await q.order("name").limit(opts.limit ?? 200);
  if (error) fail("list", error);
  return (data as Row[]).map(toCustomer);
}

export async function getCustomer(businessId: string, id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .select(COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("get", error);
  return data ? toCustomer(data as Row) : null;
}

export async function insertCustomer(businessId: string, input: CustomerInput) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customers")
    .insert({ business_id: businessId, ...input })
    .select("id")
    .single();
  if (error) fail("insert", error);
  return data.id as string;
}

/** Returns false when no row matched (missing, or another business's ID). */
export async function updateCustomer(
  businessId: string,
  id: string,
  patch: Partial<CustomerInput> & { archivedAt?: string | null },
) {
  const supabase = await createClient();
  const { archivedAt, ...fields } = patch;
  const row: Record<string, unknown> = { ...fields };
  if (archivedAt !== undefined) row.archived_at = archivedAt;
  const { data, error } = await supabase
    .from("customers")
    .update(row)
    .eq("business_id", businessId)
    .eq("id", id)
    .select("id");
  if (error) fail("update", error);
  return (data ?? []).length > 0;
}

export type CustomerHistory = {
  appointments: {
    id: string;
    startsAt: string;
    status: AppointmentStatus;
    priceCents: number;
    serviceName: string;
  }[];
  sales: { id: string; occurredOn: string; amountCents: number; description: string }[];
};

/** Appointment and sale history for a profile, newest first (PRD US-2.3). */
export async function getCustomerHistory(businessId: string, customerId: string): Promise<CustomerHistory> {
  const supabase = await createClient();
  const [appts, sales] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, starts_at, status, price_cents, services ( name )")
      .eq("business_id", businessId)
      .eq("customer_id", customerId)
      .order("starts_at", { ascending: false })
      .limit(100),
    supabase
      .from("transactions")
      .select("id, occurred_on, amount_cents, description")
      .eq("business_id", businessId)
      .eq("customer_id", customerId)
      .eq("kind", "sale")
      .order("occurred_on", { ascending: false })
      .limit(100),
  ]);
  if (appts.error) fail("history.appointments", appts.error);
  if (sales.error) fail("history.sales", sales.error);

  return {
    appointments: appts.data.map((a) => ({
      id: a.id as string,
      startsAt: a.starts_at as string,
      status: a.status as AppointmentStatus,
      priceCents: Number(a.price_cents),
      serviceName: (a.services as unknown as { name: string } | null)?.name ?? "—",
    })),
    sales: sales.data.map((s) => ({
      id: s.id as string,
      occurredOn: s.occurred_on as string,
      amountCents: Number(s.amount_cents),
      description: s.description as string,
    })),
  };
}
