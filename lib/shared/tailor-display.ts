/** Applied successfully — no review card. */
const SILENT_WARNING =
  /adjusted to fit guardrails|reordered with guardrail fixes|Layout guardrails adjusted|Used deterministic headline from JD|Used job-focused skill order/i;

/** Informational only (not a problem). */
const INFO_WARNING = /^Projects on this resume \(JD fit\):/;

export function partitionTailorWarnings(warnings: string[]): {
  review: string[];
  info: string[];
} {
  const review: string[] = [];
  const info: string[] = [];
  for (const w of warnings) {
    if (SILENT_WARNING.test(w)) continue;
    if (INFO_WARNING.test(w)) {
      info.push(w);
      continue;
    }
    review.push(w);
  }
  return { review, info };
}
