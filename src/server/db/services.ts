import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { ServiceInput } from "@/schemas/service";

/**
 * Data access for services. Every function takes the businessId resolved by
 * requireBusiness() (never from the client) and filters on it explicitly;
 * RLS enforces the same rule again in Postgres.
 */

export type Service = {
  id: string;
  name: string;
  priceCents: number;
  durationMinutes: number;
  isActive: boolean;
};

type Row = { id: string; name: string; price_cents: number; duration_minutes: number; is_active: boolean };
const COLUMNS = "id, name, price_cents, duration_minutes, is_active";

const toService = (r: Row): Service => ({
  id: r.id,
  name: r.name,
  priceCents: Number(r.price_cents),
  durationMinutes: r.duration_minutes,
  isActive: r.is_active,
});

function fail(op: string, error: { code?: string }): never {
  console.error(`services.${op} failed`, error.code);
  throw new Error("Something went wrong loading your services.");
}

export async function listServices(businessId: string, opts: { activeOnly?: boolean } = {}) {
  const supabase = await createClient();
  let q = supabase.from("services").select(COLUMNS).eq("business_id", businessId);
  if (opts.activeOnly) q = q.eq("is_active", true);
  const { data, error } = await q.order("is_active", { ascending: false }).order("name");
  if (error) fail("list", error);
  return (data as Row[]).map(toService);
}

export async function getService(businessId: string, id: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .select(COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("get", error);
  return data ? toService(data as Row) : null;
}

const toRow = (input: ServiceInput) => ({
  name: input.name,
  price_cents: input.priceCents,
  duration_minutes: input.durationMinutes,
});

export async function insertService(businessId: string, input: ServiceInput) {
  const supabase = await createClient();
  const { error } = await supabase.from("services").insert({ business_id: businessId, ...toRow(input) });
  if (error) fail("insert", error);
}

/** Returns false when no row matched (missing, or another business's ID). */
export async function updateService(businessId: string, id: string, patch: Partial<ServiceInput> & { isActive?: boolean }) {
  const supabase = await createClient();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.priceCents !== undefined) row.price_cents = patch.priceCents;
  if (patch.durationMinutes !== undefined) row.duration_minutes = patch.durationMinutes;
  if (patch.isActive !== undefined) row.is_active = patch.isActive;
  const { data, error } = await supabase
    .from("services")
    .update(row)
    .eq("business_id", businessId)
    .eq("id", id)
    .select("id");
  if (error) fail("update", error);
  return (data ?? []).length > 0;
}
