"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { businessSettingsSchema, createBusinessSchema } from "@/schemas/business";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { getBusinessContext, requireBusiness, requireUser } from "@/server/auth/session";
import { updateBusinessSettings } from "@/server/db/business";

export async function createBusiness(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();

  const raw = { name: String(formData.get("name") ?? ""), industry: String(formData.get("industry") ?? "") };
  const parsed = createBusinessSchema.safeParse(raw);
  if (!parsed.success) {
    return { errors: fieldErrors(parsed.error), values: raw };
  }

  // MVP supports one business per user in the UI (the data model supports many).
  // This also makes a double-submit harmless.
  if (await getBusinessContext()) redirect("/dashboard");

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_business", {
    p_name: parsed.data.name,
    p_industry: parsed.data.industry,
  });
  if (error) {
    console.error("create_business failed", error.code);
    return { message: "We couldn't create your business. Please try again.", values: raw };
  }
  redirect("/dashboard");
}

const SETTINGS_FIELDS = ["name", "industry", "timezone", "returnIntervalFallbackDays", "minVisitsForInterval"] as const;

/** Owner-only: business profile, timezone and Opportunities thresholds. */
export async function updateBusinessSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business, role } = await requireBusiness();
  const values = readForm(formData, SETTINGS_FIELDS);
  // RLS lets any member update the row; restricting settings to owners is an app rule (ADR-014).
  if (role !== "owner") return { message: "Only the business owner can change settings.", values };

  const parsed = businessSettingsSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  let saved: boolean;
  try {
    saved = await updateBusinessSettings(business.id, parsed.data);
  } catch {
    return { message: "We couldn't save your settings. Please try again.", values };
  }
  if (!saved) return { message: "We couldn't save your settings. Please try again.", values };

  // Name, timezone and thresholds are read across the app (header, dates, Opportunities).
  revalidatePath("/", "layout");
  return { success: "Settings saved.", values };
}
