import "server-only";
import type { CustomerHistory } from "@/domain/opportunities/inactive";
import { utcToZonedLocal } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000; // Supabase API caps each response; page so no history is silently dropped.

function fail(op: string, error: { code?: string }): never {
  console.error(`opportunities.${op} failed`, error.code);
  throw new Error("Something went wrong loading opportunities.");
}

/**
 * Visit history for every active (non-archived) customer with a completed
 * appointment, shaped for the pure detection rules. Visit days are calendar
 * dates in the business timezone. Read-only; nothing derived is stored.
 */
export async function customerHistoriesForOpportunities(
  businessId: string,
  timeZone: string,
  now: Date,
): Promise<CustomerHistory[]> {
  const supabase = await createClient();

  const byCustomer = new Map<string, CustomerHistory>();
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("appointments")
      .select("customer_id, starts_at, price_cents, customers!inner ( name, archived_at )")
      .eq("business_id", businessId)
      .eq("status", "completed")
      .is("customers.archived_at", null)
      .order("id")
      .range(offset, offset + PAGE - 1);
    if (error) fail("completed", error);
    for (const a of data) {
      const id = a.customer_id as string;
      const customer = a.customers as unknown as { name: string };
      let h = byCustomer.get(id);
      if (!h) {
        h = { customerId: id, customerName: customer.name, visits: [], hasUpcomingAppointment: false };
        byCustomer.set(id, h);
      }
      h.visits.push({
        day: utcToZonedLocal(a.starts_at as string, timeZone).slice(0, 10),
        priceCents: Number(a.price_cents),
      });
    }
    if (data.length < PAGE) break;
  }
  if (byCustomer.size === 0) return [];

  // Rule 6: customers who already have a future scheduled appointment.
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase
      .from("appointments")
      .select("customer_id")
      .eq("business_id", businessId)
      .eq("status", "scheduled")
      .gte("starts_at", now.toISOString())
      .order("id")
      .range(offset, offset + PAGE - 1);
    if (error) fail("upcoming", error);
    for (const a of data) {
      const h = byCustomer.get(a.customer_id as string);
      if (h) h.hasUpcomingAppointment = true;
    }
    if (data.length < PAGE) break;
  }

  return [...byCustomer.values()];
}
