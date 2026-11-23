"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { idSchema } from "@/schemas/common";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { serviceSchema } from "@/schemas/service";
import { requireBusiness } from "@/server/auth/session";
import { updateService, insertService } from "@/server/db/services";

// Server Actions are reachable by direct POST: each one authorizes itself.

const FIELDS = ["name", "priceCents", "durationMinutes"] as const;
const SAVE_FAILED = "We couldn't save this service. Please try again.";
const GONE = "This service no longer exists.";

export async function createServiceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, FIELDS);
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  try {
    await insertService(business.id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  revalidatePath("/services");
  redirect("/services");
}

export async function updateServiceAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, FIELDS);
  // `id` is a bound argument, so it is client-controlled: validate it, and the
  // business_id filter + RLS make another business's ID match nothing.
  if (!idSchema.safeParse(id).success) return { message: GONE, values };
  const parsed = serviceSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  let found: boolean;
  try {
    found = await updateService(business.id, id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  if (!found) return { message: GONE, values };
  revalidatePath("/services");
  redirect("/services");
}

/** Deactivate/reactivate. Services are never deleted, so history is preserved (PRD US-3.2). */
export async function setServiceActiveAction(formData: FormData): Promise<void> {
  const { business } = await requireBusiness();
  const id = idSchema.safeParse(formData.get("id"));
  const active = formData.get("active");
  if (!id.success || (active !== "true" && active !== "false")) return;
  await updateService(business.id, id.data, { isActive: active === "true" });
  revalidatePath("/services");
}
