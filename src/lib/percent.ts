/**
 * Parse user-entered percent text ("10", "-5", "+2.5", "12.25%") into integer
 * basis points (1% = 100 bp). String-based, like money parsing, so there is
 * no float rounding. Returns null for anything else (max two decimals).
 */
export function parsePercentToBp(input: string): number | null {
  const cleaned = input.trim().replace(/%$/, "").trim();
  const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const whole = Number(match[2]);
  const fraction = Number((match[3] ?? "").padEnd(2, "0") || "0");
  const bp = whole * 100 + fraction;
  if (!Number.isSafeInteger(bp)) return null;
  return match[1] === "-" ? -bp : bp;
}

/** Basis points as a signed percent label, e.g. -1428 -> "-14.28%", 500 -> "+5%". */
export function formatBp(bp: number, { signed = true }: { signed?: boolean } = {}): string {
  const sign = bp < 0 ? "-" : signed && bp > 0 ? "+" : "";
  const abs = Math.abs(bp);
  const whole = Math.trunc(abs / 100);
  const frac = abs % 100;
  return `${sign}${whole}${frac === 0 ? "" : `.${String(frac).padStart(2, "0").replace(/0$/, "")}`}%`;
}
