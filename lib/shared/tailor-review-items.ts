import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";

type Change = TailorResponse["changes"][number];

/** Only diffs the user should review — AI fallback / not applied, not every successful edit. */
export function changesNeedingReview(
  warnings: string[],
  changes: Change[],
  resume: ResumeView,
): Change[] {
  const reviewWarnings = warnings.filter(
    (w) =>
      /Kept original|unavailable/i.test(w) &&
      !/Projects on this resume/i.test(w) &&
      !/deterministic headline/i.test(w),
  );
  if (!reviewWarnings.length) return [];

  return changes.filter((c) => changeTiedToReviewWarning(c, reviewWarnings, resume));
}

function changeTiedToReviewWarning(c: Change, warnings: string[], resume: ResumeView): boolean {
  if (
    warnings.some((w) => /Kept original summary|summary unavailable/i.test(w)) &&
    c.factId === "summary"
  ) {
    return true;
  }
  if (c.factId.startsWith("project:")) {
    const id = c.factId.slice("project:".length);
    const name = resume.projects.find((p) => p.id === id)?.name;
    if (name && warnings.some((w) => w.startsWith(`Kept original description for ${name}`))) {
      return true;
    }
  }
  for (const exp of resume.experience) {
    if (warnings.some((w) => w.includes(`Kept original bullets for ${exp.company}`))) {
      if (exp.bullets.some((b) => b.sourceFactIds.includes(c.factId))) return true;
    }
  }
  return false;
}
/** Server review items plus any fallback-tied diffs not already covered. */
export function mergeReviewChanges(
  reviewItems: TailorResponse["reviewItems"],
  warnings: string[],
  changes: Change[],
  resume: ResumeView,
): Change[] {
  const byId = new Map<string, Change>();
  for (const item of reviewItems ?? []) byId.set(item.factId, item);
  for (const c of changesNeedingReview(warnings, changes, resume)) {
    if (!byId.has(c.factId)) byId.set(c.factId, c);
  }
  return [...byId.values()];
}
