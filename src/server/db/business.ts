import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { BusinessSettingsInput } from "@/schemas/business";

/**
 * Update the business profile and Opportunities settings. `businessId` comes
 * from requireBusiness(); RLS (businesses_update) checks membership again.
 * Returns false when no row was updated.
 */
export async function updateBusinessSettings(businessId: string, input: BusinessSettingsInput): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .update({
      name: input.name,
      industry: input.industry,
      timezone: input.timezone,
      return_interval_fallback_days: input.returnIntervalFallbackDays,
      min_visits_for_interval: input.minVisitsForInterval,
    })
    .eq("id", businessId)
    .select("id");
  if (error) {
    console.error("business.updateSettings failed", error.code);
    throw new Error("Something went wrong saving your settings.");
  }
  return (data ?? []).length > 0;
}
