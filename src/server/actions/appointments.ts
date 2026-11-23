"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { transitionAppointment } from "@/domain/appointments/status";
import { makeAppointmentSchema, statusChangeSchema } from "@/schemas/appointment";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { requireBusiness } from "@/server/auth/session";
import { getAppointmentStatus, insertAppointment, updateAppointmentStatus } from "@/server/db/appointments";
import { getCustomer } from "@/server/db/customers";
import { getService } from "@/server/db/services";

// Server Actions are reachable by direct POST: each one authorizes itself.

const FIELDS = ["customerId", "serviceId", "startsAt", "notes"] as const;

export async function createAppointmentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, FIELDS);
  const parsed = makeAppointmentSchema(business.timezone).safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  const input = parsed.data;

  try {
    // Both lookups are scoped to this business, so a foreign ID reads as missing.
    const [customer, service] = await Promise.all([
      getCustomer(business.id, input.customerId),
      getService(business.id, input.serviceId),
    ]);
    if (!customer || customer.archivedAt) {
      return { errors: { customerId: ["Choose an active customer."] }, values };
    }
    if (!service || !service.isActive) {
      return { errors: { serviceId: ["Choose an active service."] }, values };
    }
    // Price snapshot from the service, never from the client (PRD M4).
    await insertAppointment(business.id, { ...input, priceCents: service.priceCents });
  } catch {
    return { message: "We couldn't book this appointment. Please try again.", values };
  }
  revalidatePath("/appointments");
  revalidatePath(`/customers/${input.customerId}`);
  redirect("/appointments");
}

/**
 * Status change from a list button. The domain function decides whether the
 * move is allowed; the update is compare-and-set on the current status.
 * Completing an appointment does NOT record a sale (PRD M4).
 */
export async function setAppointmentStatusAction(formData: FormData): Promise<void> {
  const { business } = await requireBusiness();
  const parsed = statusChangeSchema.safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return;
  const { id, status } = parsed.data;

  const from = await getAppointmentStatus(business.id, id);
  if (!from) return;
  const result = transitionAppointment(from, status, new Date());
  if (!result.ok) {
    console.warn("appointment transition rejected", from, status);
    return;
  }
  if (result.changed) {
    await updateAppointmentStatus(business.id, id, from, result.status, result.completedAt);
  }
  revalidatePath("/appointments");
}
