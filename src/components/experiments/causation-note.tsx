import { Info } from "lucide-react";

/** Required copy (PRD M9): before/after change is not proof of cause. */
export function CausationNote() {
  return (
    <p className="flex gap-2 rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        A change you see after an experiment does not prove the experiment caused it. Seasons, weather, holidays and
        other changes you made at the same time can move the same numbers.
      </span>
    </p>
  );
}
