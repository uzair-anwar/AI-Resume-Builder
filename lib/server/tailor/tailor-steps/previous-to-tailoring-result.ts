import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { TailoringResult } from "@/lib/schemas/tailoring";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import { defaultSummaryText } from "@/lib/server/tailor/step-validation-helpers";

/** Merge AI step state into a TailoringResult, filling gaps from the master resume. */
export function previousToTailoringResult(
  state: TailorStepPrevious,
  resume: MasterResume,
): TailoringResult {
  return {
    headline: state.headline ?? resume.person.defaultHeadline,
    summary: state.summary ?? defaultSummaryText(resume),
    selectedSkillIds: state.selectedSkillIds ?? resume.skills.map((s) => s.id),
    skillCategoryOrder: state.skillCategoryOrder ?? resume.skillCategories.map((c) => c.id),
    experience:
      state.experience ??
      resume.experience.map((e) => ({
        experienceId: e.id,
        bullets: e.facts.map((f) => ({ text: f.text, sourceFactIds: [f.id] })),
      })),
    projects:
      state.projects ??
      resume.projects.map((p) => ({
        projectId: p.id,
        description: p.facts.map((f) => f.text).join(" "),
        sourceFactIds: p.facts.map((f) => f.id),
      })),
    requirementNotes: [],
    warnings: [],
  };
}
