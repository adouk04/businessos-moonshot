import "server-only";
import type { ExperimentStatus } from "@/domain/experiments/lifecycle";
import { createClient } from "@/lib/supabase/server";
import type { DecisionInput, ExperimentInput } from "@/schemas/experiment";

/**
 * Data access for experiments and the decision log (Business Memory).
 * Every function takes the businessId resolved by requireBusiness() and filters
 * on it; RLS and the composite foreign key (experiment_id, business_id) enforce
 * the same rules in Postgres.
 */

export type Experiment = {
  id: string;
  name: string;
  hypothesis: string;
  startDate: string | null;
  endDate: string | null;
  targetMetric: string;
  baselineValue: string;
  proposedAction: string;
  expectedOutcome: string;
  actualOutcome: string;
  status: ExperimentStatus;
  notes: string;
};

type ExperimentRow = {
  id: string;
  name: string;
  hypothesis: string;
  start_date: string | null;
  end_date: string | null;
  target_metric: string;
  baseline_value: string;
  proposed_action: string;
  expected_outcome: string;
  actual_outcome: string;
  status: ExperimentStatus;
  notes: string;
};

const EXPERIMENT_COLUMNS =
  "id, name, hypothesis, start_date, end_date, target_metric, baseline_value, proposed_action, expected_outcome, actual_outcome, status, notes";

const toExperiment = (r: ExperimentRow): Experiment => ({
  id: r.id,
  name: r.name,
  hypothesis: r.hypothesis,
  startDate: r.start_date,
  endDate: r.end_date,
  targetMetric: r.target_metric,
  baselineValue: r.baseline_value,
  proposedAction: r.proposed_action,
  expectedOutcome: r.expected_outcome,
  actualOutcome: r.actual_outcome,
  status: r.status,
  notes: r.notes,
});

const experimentRow = (input: ExperimentInput) => ({
  name: input.name,
  hypothesis: input.hypothesis,
  start_date: input.startDate,
  end_date: input.endDate,
  target_metric: input.targetMetric,
  baseline_value: input.baselineValue,
  proposed_action: input.proposedAction,
  expected_outcome: input.expectedOutcome,
  actual_outcome: input.actualOutcome,
  notes: input.notes,
});

function fail(op: string, error: { code?: string }): never {
  console.error(`experiments.${op} failed`, error.code);
  throw new Error("Something went wrong loading your experiments.");
}

// Order for the list: active first, then drafts, then finished; newest first within each.
const STATUS_ORDER: Record<ExperimentStatus, number> = { active: 0, draft: 1, completed: 2, cancelled: 3 };

export async function listExperiments(businessId: string): Promise<Experiment[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("experiments")
    .select(`${EXPERIMENT_COLUMNS}, created_at`)
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (error) fail("list", error);
  return (data as ExperimentRow[]).map(toExperiment).sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}

export async function getExperiment(businessId: string, id: string): Promise<Experiment | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("experiments")
    .select(EXPERIMENT_COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) fail("get", error);
  return data ? toExperiment(data as ExperimentRow) : null;
}

export async function insertExperiment(businessId: string, input: ExperimentInput): Promise<string> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("experiments")
    .insert({ business_id: businessId, ...experimentRow(input) })
    .select("id")
    .single();
  if (error) fail("insert", error);
  return data.id as string;
}

/** Returns false when no row matched (missing, or another business's ID). */
export async function updateExperiment(businessId: string, id: string, input: ExperimentInput): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("experiments")
    .update(experimentRow(input))
    .eq("business_id", businessId)
    .eq("id", id)
    .select("id");
  if (error) fail("update", error);
  return (data ?? []).length > 0;
}

/**
 * Applies a status change computed by the domain. `expectedStatus` makes the
 * update conditional, so two tabs can't both move the same experiment.
 */
export async function updateExperimentStatus(
  businessId: string,
  id: string,
  expectedStatus: ExperimentStatus,
  patch: { status: ExperimentStatus; startDate?: string; endDate?: string },
): Promise<boolean> {
  const supabase = await createClient();
  const row: Record<string, unknown> = { status: patch.status };
  if (patch.startDate) row.start_date = patch.startDate;
  if (patch.endDate) row.end_date = patch.endDate;
  const { data, error } = await supabase
    .from("experiments")
    .update(row)
    .eq("business_id", businessId)
    .eq("id", id)
    .eq("status", expectedStatus)
    .select("id");
  if (error) fail("status", error);
  return (data ?? []).length > 0;
}

// ---------------------------------------------------------------------------
// Decision log
// ---------------------------------------------------------------------------

export type Decision = {
  id: string;
  decision: string;
  reason: string;
  decidedOn: string;
  expectedResult: string;
  observedResult: string;
  experiment: { id: string; name: string } | null;
};

type DecisionRow = {
  id: string;
  decision: string;
  reason: string;
  decided_on: string;
  expected_result: string;
  observed_result: string;
  experiment_id: string | null;
  experiments: { id: string; name: string } | null;
};

const DECISION_COLUMNS =
  "id, decision, reason, decided_on, expected_result, observed_result, experiment_id, experiments(id, name)";

const toDecision = (r: DecisionRow): Decision => ({
  id: r.id,
  decision: r.decision,
  reason: r.reason,
  decidedOn: r.decided_on,
  expectedResult: r.expected_result,
  observedResult: r.observed_result,
  experiment: r.experiments ? { id: r.experiments.id, name: r.experiments.name } : null,
});

const decisionRow = (input: DecisionInput) => ({
  decision: input.decision,
  reason: input.reason,
  decided_on: input.decidedOn,
  expected_result: input.expectedResult,
  observed_result: input.observedResult,
  experiment_id: input.experimentId,
});

function failDecision(op: string, error: { code?: string }): never {
  console.error(`decisions.${op} failed`, error.code);
  throw new Error("Something went wrong loading your decision log.");
}

/** Newest first (PRD US-10.1); optionally only those linked to one experiment. */
export async function listDecisions(businessId: string, opts: { experimentId?: string } = {}): Promise<Decision[]> {
  const supabase = await createClient();
  let q = supabase.from("business_decisions").select(DECISION_COLUMNS).eq("business_id", businessId);
  if (opts.experimentId) q = q.eq("experiment_id", opts.experimentId);
  const { data, error } = await q
    .order("decided_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) failDecision("list", error);
  return (data as unknown as DecisionRow[]).map(toDecision);
}

export async function getDecision(businessId: string, id: string): Promise<Decision | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_decisions")
    .select(DECISION_COLUMNS)
    .eq("business_id", businessId)
    .eq("id", id)
    .maybeSingle();
  if (error) failDecision("get", error);
  return data ? toDecision(data as unknown as DecisionRow) : null;
}

export async function insertDecision(businessId: string, input: DecisionInput): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.from("business_decisions").insert({ business_id: businessId, ...decisionRow(input) });
  if (error) failDecision("insert", error);
}

export async function updateDecision(businessId: string, id: string, input: DecisionInput): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_decisions")
    .update(decisionRow(input))
    .eq("business_id", businessId)
    .eq("id", id)
    .select("id");
  if (error) failDecision("update", error);
  return (data ?? []).length > 0;
}

export async function deleteDecision(businessId: string, id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("business_decisions")
    .delete()
    .eq("business_id", businessId)
    .eq("id", id)
    .select("id");
  if (error) failDecision("delete", error);
  return (data ?? []).length > 0;
}
