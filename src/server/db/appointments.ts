import "server-only";
import type { AppointmentStatus } from "@/domain/appointments/status";
import { createClient } from "@/lib/supabase/server";

/**
 * Data access for appointments. Every function takes the businessId resolved
 * by requireBusiness(); RLS and composite FKs enforce tenancy again in Postgres.
 */

export type AppointmentListItem = {
  id: string;
  startsAt: string;
  status: AppointmentStatus;
  priceCents: number;
  notes: string;
  customer: { id: string; name: string };
  serviceName: string;
  hasSale: boolean;
};

function fail(op: string, error: { code?: string }): never {
  console.error(`appointments.${op} failed`, error.code);
  throw new Error("Something went wrong loading your appointments.");
}

/** Upcoming: start >= now, soonest first. Past: start < now, most recent first. */
export async function listAppointments(
  businessId: string,
  opts: { view: "upcoming" | "past"; now: Date; limit?: number },
): Promise<AppointmentListItem[]> {
  const supabase = await createClient();
  let q = supabase
    .from("appointments")
    .select("id, starts_at, status, price_cents, notes, customers ( id, name ), services ( name ), transactions ( kind )")
    .eq("business_id", businessId);
  const now = opts.now.toISOString();
  q = opts.view === "upcoming" ? q.gte("starts_at", now) : q.lt("starts_at", now);
  const { data, error } = await q.order("starts_at", { ascending: opts.view === "upcoming" }).limit(opts.limit ?? 100);
  if (error) fail("list", error);

  return data.map((a) => {
    const customer = a.customers as unknown as { id: string; name: string } | null;
    const service = a.services as unknown as { name: string } | null;
    const txns = (a.transactions as unknown as { kind: string }[] | null) ?? [];
    return {
      id: a.id as string,
      startsAt: a.starts_at as string,
      status: a.status as AppointmentStatus,
      priceCents: Number(a.price_cents),
      notes: a.notes as string,
      customer: customer ?? { id: "", name: "—" },
      serviceName: service?.name ?? "—",
      hasSale: txns.some((t) => t.kind === "sale"),
    };
  });
}

export async function insertAppointment(
  businessId: string,
  input: { customerId: string; serviceId: string; startsAt: string; priceCents: number; notes: string },
) {
  const supabase = await createClient();
  const { error } = await supabase.from("appointments").insert({
    business_id: businessId,
    customer_id: input.customerId,
    service_id: input.serviceId,
    starts_at: input.startsAt,
    price_cents: input.priceCents,
    notes: input.notes,
  });
  if (error) fail("insert", error);
}

export async function getAppointmentStatus(businessId: string, id: string): Promise<AppointmentStatus | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .select("status")
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("getStatus", error);
  return (data?.status as AppointmentStatus | undefined) ?? null;
}

/**
 * Compare-and-set status change: only applies if the row is still in `from`,
 * so two concurrent clicks can't both apply a transition. Returns false if the
 * row changed underneath (or doesn't exist).
 */
export async function updateAppointmentStatus(
  businessId: string,
  id: string,
  from: AppointmentStatus,
  to: AppointmentStatus,
  completedAt: Date | null,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("appointments")
    .update({ status: to, completed_at: completedAt?.toISOString() ?? null })
    .eq("business_id", businessId)
    .eq("id", id)
    .eq("status", from)
    .select("id");
  if (error) fail("updateStatus", error);
  return (data ?? []).length > 0;
}

/**
 * Status of every appointment starting in [startIso, endIso), for counts.
 * Paged because the Supabase API caps each response (1000 rows by default).
 */
export async function appointmentStatusesBetween(businessId: string, startIso: string, endIso: string) {
  const supabase = await createClient();
  const PAGE = 1000;
  const statuses: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("appointments")
      .select("status")
      .eq("business_id", businessId)
      .gte("starts_at", startIso)
      .lt("starts_at", endIso)
      .order("id")
      .range(offset, offset + PAGE - 1);
    if (error) fail("statusesBetween", error);
    statuses.push(...data.map((r) => r.status as string));
    if (data.length < PAGE) break;
  }
  return statuses;
}
