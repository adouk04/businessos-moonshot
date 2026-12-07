import type { z } from "zod";

/** Shape returned by server actions to `useActionState` forms. */
export type FormState = {
  /** Field-level messages keyed by field name. */
  errors?: Record<string, string[]>;
  /** Form-level, user-safe message. */
  message?: string;
  /** Form-level confirmation for forms that stay on the page after saving. */
  success?: string;
  /** Echoed values (never passwords) so the form can repopulate. */
  values?: Record<string, string>;
} | undefined;

/** Read named text fields from FormData as strings ("" when missing). */
export function readForm<K extends string>(formData: FormData, keys: readonly K[]): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const key of keys) {
    const v = formData.get(key);
    out[key] = typeof v === "string" ? v : "";
  }
  return out;
}

export function fieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
