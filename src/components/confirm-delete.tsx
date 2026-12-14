"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { FormState } from "@/schemas/form";

/**
 * Two-step delete: the first click asks for confirmation in place, the second
 * deletes (PRD: confirmation before destructive actions). Without JavaScript
 * the form still needs both steps, because only the confirm button submits.
 */
export function ConfirmDelete({
  action,
  id,
  itemLabel,
  warning = "This can't be undone.",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  id: string;
  /** Used in accessible names, e.g. "Delete sale of $45.00 on Dec 1, 2026". */
  itemLabel: string;
  warning?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState(action, undefined);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        aria-label={`Delete ${itemLabel}`}
        onClick={() => setConfirming(true)}
      >
        Delete
      </Button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center justify-end gap-1.5">
      <input type="hidden" name="id" value={id} />
      <span className="text-xs text-muted-foreground">{warning}</span>
      <Button
        ref={confirmRef}
        type="submit"
        variant="destructive"
        size="sm"
        disabled={pending}
        aria-label={`Confirm delete ${itemLabel}`}
      >
        {pending ? "Deleting…" : "Confirm delete"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={pending}>
        Cancel
      </Button>
      {state?.message && (
        <p role="alert" className="w-full text-right text-sm text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
