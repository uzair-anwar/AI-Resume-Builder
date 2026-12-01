import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import { projectNameFromKeptOriginalWarning } from "@/lib/server/tailor/tailor-ai-failure";

type ReviewItem = NonNullable<TailorResponse["reviewItems"]>[number];

function norm(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Diffs worth showing when AI copy did not land on the resume (incl. stored AI attempts). */
export function buildTailorReviewItems(
  resume: MasterResume,
  warnings: string[],
  changes: TailorResponse["changes"],
  previous: TailorStepPrevious,
): ReviewItem[] {
  const items: ReviewItem[] = [];
  const seen = new Set<string>();

  const push = (item: ReviewItem) => {
    if (seen.has(item.factId)) return;
    if (!item.tailored.trim()) return;
    if (norm(item.original) === norm(item.tailored)) return;
    seen.add(item.factId);
    items.push(item);
  };

  for (const w of warnings) {
    const name = projectNameFromKeptOriginalWarning(w);
    if (!name) continue;
    const src = resume.projects.find((p) => p.name === name);
    if (!src) continue;
    const original = src.facts.map((f) => f.text).join("\n");
    const suggested = previous.projectAiSuggestions?.[src.id]?.trim();
    const tailored = suggested && norm(suggested) !== norm(original) ? suggested : "";
    push({ factId: `project:${src.id}`, original, tailored });
  }

  for (const c of changes) {
    if (c.factId.startsWith("project:")) continue;
    const keepSummary =
      warnings.some((w) => /Kept original summary/i.test(w)) && c.factId === "summary";
    const keepHeadline =
      warnings.some((w) => /Kept original headline/i.test(w)) && c.factId === "headline";
    const keepBullet = warnings.some((w) => /Kept original bullets for/.test(w));
    if (
      keepSummary ||
      keepHeadline ||
      (keepBullet && c.factId !== "summary" && c.factId !== "headline")
    ) {
      push(c);
    }
  }

  return items;
}
