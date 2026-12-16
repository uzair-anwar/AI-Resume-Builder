import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";

type Change = TailorResponse["changes"][number];

export type ChangeOnResumeState = "master" | "tailored" | "custom";

function normalizeCompareText(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function currentTextForChange(resume: ResumeView, change: Change): string {
  const { factId } = change;
  if (factId === "summary") return resume.summary;
  if (factId === "headline") return resume.headline;
  if (factId.startsWith("project:")) {
    const projectId = factId.slice("project:".length);
    const p = resume.projects.find((x) => x.id === projectId);
    if (!p) return "";
    if (p.description?.trim()) return p.description;
    return (p.bullets ?? []).map((b) => b.text).join(" ");
  }
  for (const exp of resume.experience) {
    const bullet = exp.bullets.find((b) => b.sourceFactIds.includes(factId));
    if (bullet) return bullet.text;
  }
  return "";
}

/** Whether the live resume matches master, AI suggestion, or something else. */
export function changeOnResume(resume: ResumeView, change: Change): ChangeOnResumeState {
  const current = normalizeCompareText(currentTextForChange(resume, change));
  const original = normalizeCompareText(change.original);
  const tailored = normalizeCompareText(change.tailored);
  if (tailored.length > 0 && current === tailored) return "tailored";
  if (current === original) return "master";
  return "custom";
}