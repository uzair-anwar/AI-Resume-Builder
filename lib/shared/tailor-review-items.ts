import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import { changeOnResume } from "@/lib/shared/tailor-change-state";

type Change = TailorResponse["changes"][number];

function warningAppliesToChange(w: string, c: Change, resume: ResumeView): boolean {
  if (
    (w.includes("Kept original summary") || w.includes("summary unavailable")) &&
    c.factId === "summary"
  ) {
    return true;
  }
  if (c.factId.startsWith("project:")) {
    const id = c.factId.slice("project:".length);
    const name = resume.projects.find((p) => p.id === id)?.name;
    return !!name && w.startsWith(`Kept original description for ${name}`);
  }
  for (const exp of resume.experience) {
    if (w.includes(`Kept original bullets for ${exp.company}`)) {
      if (exp.bullets.some((b) => b.sourceFactIds.includes(c.factId))) return true;
    }
  }
  return false;
}

/** Hide fallback warnings once the user put AI wording on the resume. */
export function filterResolvedReviewWarnings(
  warnings: string[],
  resume: ResumeView,
  reviewChanges: Change[],
): string[] {
  return warnings.filter((w) => {
    if (!/Kept original|unavailable/i.test(w)) return true;
    for (const c of reviewChanges) {
      if (warningAppliesToChange(w, c, resume) && changeOnResume(resume, c) === "tailored") {
        return false;
      }
    }
    return true;
  });
}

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
  return warnings.some((w) => warningAppliesToChange(w, c, resume));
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
