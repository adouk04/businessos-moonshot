"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { idSchema } from "@/schemas/common";
import { customerSchema } from "@/schemas/customer";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { requireBusiness } from "@/server/auth/session";
import { insertCustomer, updateCustomer } from "@/server/db/customers";

// Server Actions are reachable by direct POST: each one authorizes itself.

const FIELDS = ["name", "email", "phone", "notes"] as const;
const SAVE_FAILED = "We couldn't save this customer. Please try again.";
const GONE = "This customer no longer exists.";

export async function createCustomerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, FIELDS);
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  let id: string;
  try {
    id = await insertCustomer(business.id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}

export async function updateCustomerAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, FIELDS);
  if (!idSchema.safeParse(id).success) return { message: GONE, values };
  const parsed = customerSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  let found: boolean;
  try {
    found = await updateCustomer(business.id, id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  if (!found) return { message: GONE, values };
  revalidatePath("/customers");
  redirect(`/customers/${id}`);
}

/** Archive/unarchive. Customers are never deleted, so their history is kept (ADR-011). */
export async function setCustomerArchivedAction(formData: FormData): Promise<void> {
  const { business } = await requireBusiness();
  const id = idSchema.safeParse(formData.get("id"));
  const archived = formData.get("archived");
  if (!id.success || (archived !== "true" && archived !== "false")) return;
  await updateCustomer(business.id, id.data, { archivedAt: archived === "true" ? new Date().toISOString() : null });
  revalidatePath("/customers");
  revalidatePath(`/customers/${id.data}`);
}
