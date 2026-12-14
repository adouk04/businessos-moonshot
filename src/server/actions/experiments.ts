"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isExperimentStatus, transition } from "@/domain/experiments/lifecycle";
import { todayIn } from "@/lib/dates";
import { idSchema } from "@/schemas/common";
import {
  DECISION_FIELDS,
  decisionSchema,
  EXPERIMENT_FIELDS,
  experimentSchema,
  type DecisionInput,
} from "@/schemas/experiment";
import { fieldErrors, readForm, type FormState } from "@/schemas/form";
import { requireBusiness } from "@/server/auth/session";
import {
  deleteDecision,
  getExperiment,
  insertDecision,
  insertExperiment,
  updateDecision,
  updateExperiment,
  updateExperimentStatus,
} from "@/server/db/experiments";

// Server Actions are reachable by direct POST: each one authorizes itself.

const SAVE_FAILED = "We couldn't save this experiment. Please try again.";
const GONE = "This experiment no longer exists.";

export async function createExperimentAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, EXPERIMENT_FIELDS);
  const parsed = experimentSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  let id: string;
  try {
    id = await insertExperiment(business.id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  revalidatePath("/intelligence/experiments");
  redirect(`/intelligence/experiments/${id}`);
}

export async function updateExperimentAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, EXPERIMENT_FIELDS);
  if (!idSchema.safeParse(id).success) return { message: GONE, values };
  const parsed = experimentSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };

  // A completed experiment must keep an actual outcome (the domain rule for completing).
  const current = await getExperiment(business.id, id);
  if (!current) return { message: GONE, values };
  if (current.status === "completed" && parsed.data.actualOutcome === "") {
    return { errors: { actualOutcome: ["A completed experiment needs its actual outcome."] }, values };
  }

  let found: boolean;
  try {
    found = await updateExperiment(business.id, id, parsed.data);
  } catch {
    return { message: SAVE_FAILED, values };
  }
  if (!found) return { message: GONE, values };
  revalidatePath("/intelligence/experiments");
  redirect(`/intelligence/experiments/${id}`);
}

/** Status buttons on the experiment page. Rules live in the domain (transition). */
export async function setExperimentStatusAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const id = idSchema.safeParse(formData.get("id"));
  const to = formData.get("status");
  if (!id.success || !isExperimentStatus(to)) return { message: GONE };

  const exp = await getExperiment(business.id, id.data);
  if (!exp) return { message: GONE };
  const result = transition(exp, to, todayIn(business.timezone));
  if (!result.ok) return { message: result.message };

  let ok: boolean;
  try {
    ok = await updateExperimentStatus(business.id, exp.id, exp.status, result.patch);
  } catch {
    return { message: SAVE_FAILED };
  }
  if (!ok) return { message: "This experiment was changed elsewhere. Reload the page and try again." };
  revalidatePath("/intelligence/experiments");
  revalidatePath(`/intelligence/experiments/${exp.id}`);
  return undefined;
}

// ---------------------------------------------------------------------------
// Decision log (Business Memory)
// ---------------------------------------------------------------------------

const DECISION_SAVE_FAILED = "We couldn't save this decision. Please try again.";
const DECISION_GONE = "This decision no longer exists.";

/** The linked experiment must belong to this business (PRD M10). The DB's composite FK enforces it too. */
async function checkLinkedExperiment(businessId: string, input: DecisionInput) {
  if (!input.experimentId) return true;
  return (await getExperiment(businessId, input.experimentId)) !== null;
}

function afterDecisionSaved(input: DecisionInput): never {
  revalidatePath("/intelligence/memory");
  if (input.experimentId) revalidatePath(`/intelligence/experiments/${input.experimentId}`);
  redirect("/intelligence/memory");
}

export async function createDecisionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, DECISION_FIELDS);
  const parsed = decisionSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  if (!(await checkLinkedExperiment(business.id, parsed.data))) {
    return { errors: { experimentId: ["Choose an experiment from the list."] }, values };
  }

  try {
    await insertDecision(business.id, parsed.data);
  } catch {
    return { message: DECISION_SAVE_FAILED, values };
  }
  afterDecisionSaved(parsed.data);
}

export async function updateDecisionAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const values = readForm(formData, DECISION_FIELDS);
  if (!idSchema.safeParse(id).success) return { message: DECISION_GONE, values };
  const parsed = decisionSchema.safeParse(values);
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values };
  if (!(await checkLinkedExperiment(business.id, parsed.data))) {
    return { errors: { experimentId: ["Choose an experiment from the list."] }, values };
  }

  let found: boolean;
  try {
    found = await updateDecision(business.id, id, parsed.data);
  } catch {
    return { message: DECISION_SAVE_FAILED, values };
  }
  if (!found) return { message: DECISION_GONE, values };
  afterDecisionSaved(parsed.data);
}

export async function deleteDecisionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const id = idSchema.safeParse(formData.get("id"));
  if (!id.success) return { message: DECISION_GONE };
  try {
    await deleteDecision(business.id, id.data);
  } catch {
    return { message: "We couldn't delete this decision. Please try again." };
  }
  revalidatePath("/intelligence/memory");
  revalidatePath("/intelligence/experiments", "layout");
  return undefined;
}
