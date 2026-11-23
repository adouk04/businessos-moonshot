/**
 * Turn free-text search input into a safe term for a PostgREST `or()` filter
 * with `ilike`. Characters with meaning in that syntax (`,` `(` `)` are
 * filter separators/grouping; `*` `%` `_` `\` are wildcards/escapes; `"` quotes)
 * are replaced with spaces (dots are safe inside a value: PostgREST splits
 * only the first two) so user input can never add filters or wildcards.
 * Returns null when nothing searchable is left.
 */
export function toSearchTerm(input: string | null | undefined, maxLength = 80): string | null {
  if (!input) return null;
  const cleaned = input
    .slice(0, maxLength)
    .replace(/[,()*%_\\"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}
