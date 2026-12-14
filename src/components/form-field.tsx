import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type ControlProps = {
  id: string;
  name: string;
  "aria-invalid": boolean;
  "aria-describedby": string | undefined;
};

/**
 * Label + control + field-level error/hint with the accessibility wiring done
 * once. The control is rendered by `children` so any input type fits.
 */
export function FormField({
  name,
  label,
  errors,
  hint,
  className,
  children,
}: {
  name: string;
  label: string;
  errors?: string[];
  hint?: string;
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  // useId, not the field name: Next keeps recently visited pages mounted but
  // hidden, so two forms with the same field names can be in the DOM at once,
  // and name-based ids would point a label at the hidden page's input.
  const id = `field-${name}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const error = errors?.[0];
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, name, "aria-invalid": !!error, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted-foreground">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

export function FormMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

/** Native <select> styled to match shadcn inputs (native keeps forms and tests simple). */
export const selectClassName =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30";
