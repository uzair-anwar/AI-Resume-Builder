import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import {
  UnifiedTailorResponseSchema,
  type UnifiedTailorResponse,
} from "@/lib/schemas/tailoring-unified";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import { columnWidth, bodySize } from "@/lib/resume/layout/active";
import { activeProfile } from "@/lib/resume/layout/profile";
import type { RoleFamily } from "@/lib/server/ats/role-families";
import type { ValidationIssue } from "@/lib/server/resume/validate-tailoring";
import { fitToMaxWrappedLines, stripDisallowedNumbers } from "@/lib/server/text-sanitize";
import { normalizeTypography as nt } from "@/lib/shared/text-normalize";
import {
  coerceExperienceStep,
  coerceHeadlineStep,
  coerceProjectStep,
  coerceSkillsStep,
  coerceSummaryStep,
  peekProjectDescription,
  salvageProjectStep,
} from "@/lib/server/tailor/step-coercion";
import { defaultSummaryText, extractNumbers } from "@/lib/server/tailor/step-validation-helpers";
import {
  fallbackExperience,
  fallbackProject,
  validateExperienceStep,
  validateHeadlineStep,
  validateProjectStep,
  validateSkillsStep,
  validateSummaryStep,
} from "@/lib/server/tailor/step-validators";
import { keptOriginalProjectWarning } from "@/lib/server/tailor/tailor-ai-failure";
import {
  buildSkillCandidateSet,
  deterministicSkillOrder,
} from "@/lib/server/tailor/tailor-steps/build-skills";

export type UnifiedValidateResult =
  { ok: true; data: UnifiedTailorResponse } | { ok: false; issues: ValidationIssue[] };

export function validateUnifiedTailor(
  raw: unknown,
  tailoring: MasterResume,
  analysis: JobAnalysis,
  family: RoleFamily,
): UnifiedValidateResult {
  const parsed = UnifiedTailorResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      issues: [{ code: "SCHEMA", message: parsed.error.message.slice(0, 400) }],
    };
  }

  const issues: ValidationIssue[] = [];
  const data = parsed.data;

  const expIds = new Set(tailoring.experience.map((e) => e.id));
  const projIds = new Set(tailoring.projects.map((p) => p.id));
  if (data.experience.length !== expIds.size) {
    issues.push({
      code: "EXPERIENCE",
      message: `Expected ${expIds.size} experience entries`,
    });
  }
  if (data.projects.length !== projIds.size) {
    issues.push({
      code: "PROJECTS",
      message: `Expected ${projIds.size} project entries`,
    });
  }
  for (const exp of data.experience) {
    if (!expIds.has(exp.experienceId)) {
      issues.push({ code: "EXPERIENCE", message: `Unknown experienceId ${exp.experienceId}` });
    }
  }
  for (const proj of data.projects) {
    if (!projIds.has(proj.projectId)) {
      issues.push({ code: "PROJECTS", message: `Unknown projectId ${proj.projectId}` });
    }
  }

  const summaryResult = validateSummaryStep({ summary: data.summary }, tailoring, analysis);
  if (!summaryResult.ok) issues.push(...summaryResult.issues);

  const candidates = buildSkillCandidateSet(tailoring, analysis, family);
  const skillsPayload = {
    selectedSkillIds: data.selectedSkillIds,
    skillCategoryOrder: data.skillCategoryOrder,
  };
  const skillsResult = validateSkillsStep(skillsPayload, tailoring, analysis, candidates, family);
  if (!skillsResult.ok) issues.push(...skillsResult.issues);

  for (const exp of data.experience) {
    const r = validateExperienceStep(
      { bullets: exp.bullets },
      tailoring,
      analysis,
      exp.experienceId,
    );
    if (!r.ok) {
      issues.push(
        ...r.issues.map((i) => ({
          ...i,
          message: `${exp.experienceId}: ${i.message}`,
        })),
      );
    }
  }

  for (const proj of data.projects) {
    const r = validateProjectStep(
      { description: proj.description, sourceFactIds: proj.sourceFactIds },
      tailoring,
      analysis,
      proj.projectId,
    );
    if (!r.ok) {
      issues.push(
        ...r.issues.map((i) => ({
          ...i,
          message: `${proj.projectId}: ${i.message}`,
        })),
      );
    }
  }

  const headlineResult = validateHeadlineStep({ headline: data.headline }, tailoring, analysis);
  if (!headlineResult.ok) issues.push(...headlineResult.issues);

  if (issues.length) return { ok: false, issues };
  return { ok: true, data };
}

export type CoercedUnifiedResult = {
  previous: TailorStepPrevious;
  warnings: string[];
};

/** Apply per-section coercion and master fallbacks to build TailorStepPrevious. */
function normText(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

/** Apply peek/sanitized AI project text onto the resume when strict coerce/salvage fail. */
export function forceApplyProjectFromAi(
  raw: unknown,
  tailoring: MasterResume,
  analysis: JobAnalysis,
  projectId: string,
): { description: string; sourceFactIds: string[] } | null {
  const src = tailoring.projects.find((p) => p.id === projectId);
  if (!src) return null;
  const original = src.facts.map((f) => f.text).join(" ");
  const peek = peekProjectDescription(raw, tailoring, analysis, projectId);
  if (!peek || !isUsableProjectSuggestion(peek, original)) return null;

  const srcNums = extractNumbers(original);
  const baseMax = analysis.lineBudgets.projects[projectId] ?? 5;
  const max = baseMax + (activeProfile().projectStyle === "bullets" ? 3 : 1);
  let description = nt(peek);
  description = stripDisallowedNumbers(description, srcNums);
  description = fitToMaxWrappedLines(description, max, columnWidth(), bodySize());
  if (!description.trim() || normText(description) === normText(original)) return null;

  return { description, sourceFactIds: src.facts.map((f) => f.id) };
}

function isUsableProjectSuggestion(suggestion: string, original: string): boolean {
  if (!suggestion.trim()) return false;
  if (normText(suggestion) === normText(original)) return false;
  if (suggestion.length < original.length * 0.55) return false;
  if (/\bMcDonald('?s)?\b/i.test(suggestion)) return false;
  return true;
}

export function coerceUnifiedTailorToPrevious(
  raw: unknown,
  tailoring: MasterResume,
  analysis: JobAnalysis,
  family: RoleFamily,
): CoercedUnifiedResult {
  const warnings: string[] = [];
  const partial: TailorStepPrevious = {};
  const candidates = buildSkillCandidateSet(tailoring, analysis, family);
  const detSkills = deterministicSkillOrder(tailoring, analysis, family);

  const summaryCoerced = coerceSummaryStep(raw, tailoring, analysis);
  if (summaryCoerced) {
    partial.summary = summaryCoerced.summary;
  } else if (raw && typeof raw === "object" && "summary" in raw) {
    const v = validateSummaryStep(raw, tailoring, analysis);
    if (v.ok) partial.summary = v.data.summary;
    else {
      warnings.push("Kept original summary wording.");
      partial.summary = defaultSummaryText(tailoring);
    }
  }

  const skillsCoerced = coerceSkillsStep(raw, tailoring, analysis, candidates, family);
  if (skillsCoerced) {
    partial.selectedSkillIds = skillsCoerced.selectedSkillIds;
    partial.skillCategoryOrder = skillsCoerced.skillCategoryOrder;
  } else {
    partial.selectedSkillIds = detSkills.selectedSkillIds;
    partial.skillCategoryOrder = detSkills.skillCategoryOrder;
    warnings.push("Used job-focused skill order (AI reorder unavailable).");
  }

  const experience: NonNullable<TailorStepPrevious["experience"]> = [];
  const rawExp =
    raw && typeof raw === "object" && Array.isArray((raw as { experience?: unknown }).experience)
      ? (raw as { experience: { experienceId: string; bullets: unknown }[] }).experience
      : [];

  for (const exp of tailoring.experience) {
    const row = rawExp.find((e) => e.experienceId === exp.id);
    const coerced = coerceExperienceStep(
      row ? { bullets: row.bullets } : raw,
      tailoring,
      analysis,
      exp.id,
    );
    if (coerced) {
      experience.push({ experienceId: exp.id, bullets: coerced.bullets });
    } else {
      warnings.push(`Kept original bullets for ${exp.company}.`);
      experience.push(fallbackExperience(tailoring, exp.id));
    }
  }
  partial.experience = experience;

  const projects: NonNullable<TailorStepPrevious["projects"]> = [];
  const rawProj =
    raw && typeof raw === "object" && Array.isArray((raw as { projects?: unknown }).projects)
      ? (
          raw as {
            projects: { projectId: string; description: string; sourceFactIds: string[] }[];
          }
        ).projects
      : [];

  for (const proj of tailoring.projects) {
    const row = rawProj.find((p) => p.projectId === proj.id);
    const payload = row ?? raw;
    const salvaged =
      coerceProjectStep(payload, tailoring, analysis, proj.id) ??
      salvageProjectStep(payload, tailoring, analysis, proj.id) ??
      forceApplyProjectFromAi(payload, tailoring, analysis, proj.id);
    if (salvaged) {
      projects.push({
        projectId: proj.id,
        description: salvaged.description,
        sourceFactIds: salvaged.sourceFactIds,
      });
    } else {
      const original = proj.facts.map((f) => f.text).join(" ");
      const suggestion = peekProjectDescription(payload, tailoring, analysis, proj.id);
      if (suggestion && isUsableProjectSuggestion(suggestion, original)) {
        partial.projectAiSuggestions = {
          ...partial.projectAiSuggestions,
          [proj.id]: suggestion,
        };
      }
      warnings.push(keptOriginalProjectWarning(proj.name));
      projects.push(fallbackProject(tailoring, proj.id));
    }
  }
  partial.projects = projects;

  const headlineCoerced = coerceHeadlineStep(raw, tailoring, analysis);
  if (headlineCoerced) {
    partial.headline = headlineCoerced.headline;
  } else if (raw && typeof raw === "object" && "headline" in raw) {
    const v = validateHeadlineStep(raw, tailoring, analysis);
    if (v.ok) partial.headline = v.data.headline;
  }

  return { previous: partial, warnings };
}

export function unifiedResponseToPrevious(data: UnifiedTailorResponse): TailorStepPrevious {
  return {
    summary: data.summary,
    selectedSkillIds: data.selectedSkillIds,
    skillCategoryOrder: data.skillCategoryOrder,
    experience: data.experience,
    projects: data.projects,
    headline: data.headline,
  };
}
