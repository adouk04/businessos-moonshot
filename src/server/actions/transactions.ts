"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { STATUS_LABELS } from "@/domain/appointments/status";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { idSchema } from "@/schemas/common";
import { expenseSchema, saleSchema } from "@/schemas/transaction";
import { requireBusiness } from "@/server/auth/session";
import { getCustomer } from "@/server/db/customers";
import { deleteTransaction, getAppointmentForSale, insertTransaction } from "@/server/db/transactions";

// Server Actions are reachable by direct POST: each one authorizes itself.

const SALE_FIELDS = ["amountCents", "occurredOn", "description", "appointmentId", "customerId", "confirmIncomplete"] as const;
const EXPENSE_FIELDS = ["amountCents", "occurredOn", "category", "description"] as const;
const SAVE_FAILED = "We couldn't save this. Please try again.";

function revalidateLedger(customerId?: string | null) {
  revalidatePath("/finances");
  revalidatePath("/dashboard");
  revalidatePath("/appointments");
  if (customerId) revalidatePath(`/customers/${customerId}`);
}

/**
 * Record a sale (PRD M5). Payment is always explicit: completing an
 * appointment never creates one, and a sale for an appointment that isn't
 * completed needs the owner's confirmation. A linked sale always takes the
 * appointment's customer; the database enforces that again (migration 0002).
 */
export async function createSaleAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, SALE_FIELDS);
  const parsed = saleSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const input = parsed.data;

  let customerId = input.customerId;
  try {
    if (input.appointmentId) {
      const appt = await getAppointmentForSale(business.id, input.appointmentId);
      if (!appt) return { message: "That appointment no longer exists.", values };
      if (appt.hasSale) return { message: "A sale is already recorded for this appointment.", values };
      if (appt.status !== "completed" && !input.confirmIncomplete) {
        return {
          errors: {
            confirmIncomplete: [
              `This appointment is ${STATUS_LABELS[appt.status].toLowerCase()}. Tick the box to record the payment anyway.`,
            ],
          },
          values,
        };
      }
      customerId = appt.customer.id;
    } else if (customerId && !(await getCustomer(business.id, customerId))) {
      return { errors: { customerId: ["Choose from the list."] }, values };
    }
  } catch {
    return { message: SAVE_FAILED, values };
  }

  const result = await insertTransaction(business.id, {
    kind: "sale",
    amountCents: input.amountCents,
    occurredOn: input.occurredOn,
    description: input.description,
    appointmentId: input.appointmentId,
    customerId,
  });
  if (!result.ok) {
    // 23505: the one-sale-per-appointment unique index (e.g. a double submit).
    if (result.code === "23505") return { message: "A sale is already recorded for this appointment.", values };
    if (result.code === "23514") return { message: "This sale doesn't match the appointment's customer.", values };
    return { message: SAVE_FAILED, values };
  }
  revalidateLedger(customerId);
  redirect("/finances");
}

export async function createExpenseAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, EXPENSE_FIELDS);
  const parsed = expenseSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  const result = await insertTransaction(business.id, { kind: "expense", ...parsed.data });
  if (!result.ok) return { message: SAVE_FAILED, values };
  revalidateLedger();
  redirect("/finances");
}

/**
 * Delete a sale or expense after the owner confirms (ConfirmDelete). Deleting a
 * sale linked to an appointment makes that appointment payable again.
 */
export async function deleteTransactionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { message: "This entry no longer exists." };
  let deleted: { customerId: string | null } | null;
  try {
    deleted = await deleteTransaction(business.id, id.data);
  } catch {
    return { message: "We couldn't delete this entry. Please try again." };
  }
  revalidateLedger(deleted?.customerId);
  return undefined;
}
