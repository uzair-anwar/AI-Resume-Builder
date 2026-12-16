import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import { splitTailoredDescriptionIntoBullets } from "@/lib/shared/tailored-project-bullets";

export type { ChangeOnResumeState } from "@/lib/shared/tailor-change-state";
export { changeOnResume } from "@/lib/shared/tailor-change-state";

type Change = TailorResponse["changes"][number];

/** Revert a single tailored field to master wording (keep original). */
export function applyKeepOriginal(resume: ResumeView, change: Change): ResumeView {
  const { factId, original } = change;
  if (factId === "summary") {
    return { ...resume, summary: original };
  }
  if (factId === "headline") {
    return { ...resume, headline: original };
  }
  if (factId.startsWith("project:")) {
    const projectId = factId.slice("project:".length);
    return {
      ...resume,
      projects: resume.projects.map((p) => {
        if (p.id !== projectId) return p;
        const lines = original
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        const stubFacts = (
          p.bullets ?? [{ text: lines[0] ?? original, sourceFactIds: [p.id] }]
        ).map((b, i) => ({
          id: b.sourceFactIds[0] ?? p.id,
          text: lines[i] ?? lines[0] ?? original,
        }));
        const bullets = stubFacts.map((f) => ({ text: f.text, sourceFactIds: [f.id] }));
        return { ...p, description: lines.join(" "), bullets };
      }),
    };
  }
  return {
    ...resume,
    experience: resume.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) =>
        b.sourceFactIds.includes(factId) ? { ...b, text: original } : b,
      ),
    })),
  };
}

/** Re-apply AI wording for one change (from diff card). */
export function applyUseTailored(resume: ResumeView, change: Change): ResumeView {
  const { factId, tailored } = change;
  if (factId === "summary") {
    return { ...resume, summary: tailored };
  }
  if (factId === "headline") {
    return { ...resume, headline: tailored };
  }
  if (factId.startsWith("project:")) {
    const projectId = factId.slice("project:".length);
    return {
      ...resume,
      projects: resume.projects.map((p) => {
        if (p.id !== projectId) return p;
        const stubFacts = (p.bullets ?? [{ text: tailored, sourceFactIds: [p.id] }]).map((b) => ({
          id: b.sourceFactIds[0] ?? p.id,
          text: b.text,
        }));
        const bullets = splitTailoredDescriptionIntoBullets(tailored, stubFacts);
        return { ...p, description: tailored, bullets };
      }),
    };
  }
  return {
    ...resume,
    experience: resume.experience.map((exp) => ({
      ...exp,
      bullets: exp.bullets.map((b) =>
        b.sourceFactIds.includes(factId) ? { ...b, text: tailored } : b,
      ),
    })),
  };
}

export function changeLabel(factId: string, resume: ResumeView): string {
  if (factId === "summary") return "Summary";
  if (factId === "headline") return "Headline";
  if (factId.startsWith("project:")) {
    const id = factId.slice("project:".length);
    return `Project: ${resume.projects.find((p) => p.id === id)?.name ?? id}`;
  }
  for (const exp of resume.experience) {
    if (exp.bullets.some((b) => b.sourceFactIds.includes(factId))) {
      return `${exp.company} — bullet`;
    }
  }
  return "Experience bullet";
}
