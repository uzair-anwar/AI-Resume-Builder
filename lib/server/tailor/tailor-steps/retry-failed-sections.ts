import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import type { RoleFamily } from "@/lib/server/ats/role-families";
import { logInfo } from "@/lib/server/log";
import {
  coerceExperienceStep,
  coerceProjectStep,
  coerceSummaryStep,
  salvageProjectStep,
} from "@/lib/server/tailor/step-coercion";
import {
  PROJECT_JSON_SCHEMA,
  SUMMARY_JSON_SCHEMA,
  EXPERIENCE_JSON_SCHEMA,
  experienceSystemPrompt,
  experienceUserPrompt,
  projectSystemPrompt,
  projectUserPrompt,
  summarySystemPrompt,
  summaryUserPrompt,
} from "@/lib/server/tailor/prompts-section";
import {
  fallbackExperience,
  fallbackProject,
  validateExperienceStep,
  validateProjectStep,
  validateSummaryStep,
} from "@/lib/server/tailor/step-validators";
import { defaultSummaryText } from "@/lib/server/tailor/step-validation-helpers";
import { forceApplyProjectFromAi } from "@/lib/server/tailor/validate-unified-tailor";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";
import { runStructuredAiCall } from "@/lib/server/tailor/tailor-steps/run-ai-structured";

function norm(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

function isFallbackSummary(text: string | undefined, resume: MasterResume): boolean {
  if (!text) return true;
  return norm(text) === norm(defaultSummaryText(resume));
}

function isFallbackProject(
  entry: { description: string } | undefined,
  resume: MasterResume,
  projectId: string,
): boolean {
  if (!entry) return true;
  const fb = fallbackProject(resume, projectId);
  return norm(entry.description) === norm(fb.description);
}

function isFallbackExperience(
  entry: { bullets: { text: string }[] } | undefined,
  resume: MasterResume,
  experienceId: string,
): boolean {
  if (!entry) return true;
  const fb = fallbackExperience(resume, experienceId);
  if (entry.bullets.length !== fb.bullets.length) return false;
  return entry.bullets.every((b, i) => norm(b.text) === norm(fb.bullets[i]?.text ?? ""));
}

/**
 * When unified JSON/coercion left sections on master copy, run focused AI calls
 * and apply sanitized model wording (same guardrails as staged steps).
 */
export async function retryFailedTailorSections(opts: {
  tailoring: MasterResume;
  jobText: string;
  analysis: JobAnalysis;
  family: RoleFamily;
  ai: TailorAiOptions;
  previous: TailorStepPrevious;
  warnings: string[];
}): Promise<{
  previous: TailorStepPrevious;
  warnings: string[];
  aiUsage?: import("@/lib/schemas/tailoring").TailorResponse["aiUsage"];
}> {
  let { previous, warnings } = opts;
  let lastUsage: import("@/lib/schemas/tailoring").TailorResponse["aiUsage"];

  if (isFallbackSummary(previous.summary, opts.tailoring)) {
    const result = await runStructuredAiCall({
      callKind: "tailor.section.summary",
      ai: opts.ai,
      messages: [
        { role: "system", content: summarySystemPrompt() },
        {
          role: "user",
          content: summaryUserPrompt(opts.jobText, opts.tailoring, opts.analysis, opts.family),
        },
      ],
      jsonSchema: SUMMARY_JSON_SCHEMA,
      maxTokens: 600,
      validate: (raw) => validateSummaryStep(raw, opts.tailoring, opts.analysis),
    });
    if (result.ok) {
      previous = { ...previous, summary: result.data.summary };
      warnings = warnings.filter((w) => !/Kept original summary/i.test(w));
      warnings.push("Summary: AI copy adjusted to fit guardrails (still tailored).");
      lastUsage = result.aiUsage;
    } else {
      const coerced = coerceSummaryStep(result.lastRaw, opts.tailoring, opts.analysis);
      if (coerced && !isFallbackSummary(coerced.summary, opts.tailoring)) {
        previous = { ...previous, summary: coerced.summary };
        warnings = warnings.filter((w) => !/Kept original summary/i.test(w));
        warnings.push("Summary: AI copy adjusted to fit guardrails (still tailored).");
        lastUsage = result.aiUsage;
      }
    }
    logInfo("unified_retry_summary", { ok: !isFallbackSummary(previous.summary, opts.tailoring) });
  }

  const experience = [...(previous.experience ?? [])];
  let experienceChanged = false;
  for (const exp of opts.tailoring.experience) {
    const row = experience.find((e) => e.experienceId === exp.id);
    if (!isFallbackExperience(row, opts.tailoring, exp.id)) continue;

    const result = await runStructuredAiCall({
      callKind: "tailor.section.experience",
      ai: opts.ai,
      messages: [
        { role: "system", content: experienceSystemPrompt() },
        {
          role: "user",
          content: experienceUserPrompt(
            opts.jobText,
            opts.tailoring,
            opts.analysis,
            exp.id,
            opts.family,
          ),
        },
      ],
      jsonSchema: EXPERIENCE_JSON_SCHEMA,
      maxTokens: 900,
      validate: (raw) => validateExperienceStep(raw, opts.tailoring, opts.analysis, exp.id),
    });
    if (result.ok) {
      const idx = experience.findIndex((e) => e.experienceId === exp.id);
      const next = { experienceId: exp.id, bullets: result.data.bullets };
      if (idx >= 0) experience[idx] = next;
      else experience.push(next);
      experienceChanged = true;
      warnings = warnings.filter((w) => !w.includes(`Kept original bullets for ${exp.company}`));
      lastUsage = result.aiUsage;
    } else {
      const coerced = coerceExperienceStep(result.lastRaw, opts.tailoring, opts.analysis, exp.id);
      if (coerced && !isFallbackExperience(coerced, opts.tailoring, exp.id)) {
        const idx = experience.findIndex((e) => e.experienceId === exp.id);
        const next = { experienceId: exp.id, bullets: coerced.bullets };
        if (idx >= 0) experience[idx] = next;
        else experience.push(next);
        experienceChanged = true;
        warnings = warnings.filter((w) => !w.includes(`Kept original bullets for ${exp.company}`));
        lastUsage = result.aiUsage;
      }
    }
  }
  if (experienceChanged) {
    previous = { ...previous, experience };
    warnings.push("Experience: AI copy adjusted to fit guardrails (still tailored).");
  }

  const projects = [...(previous.projects ?? [])];
  let projectsChanged = false;
  for (const proj of opts.tailoring.projects) {
    const row = projects.find((p) => p.projectId === proj.id);
    if (!isFallbackProject(row, opts.tailoring, proj.id)) continue;

    const result = await runStructuredAiCall({
      callKind: "tailor.section.project",
      ai: opts.ai,
      messages: [
        { role: "system", content: projectSystemPrompt() },
        {
          role: "user",
          content: projectUserPrompt(
            opts.jobText,
            opts.tailoring,
            proj.id,
            opts.analysis,
            opts.family,
          ),
        },
      ],
      jsonSchema: PROJECT_JSON_SCHEMA,
      maxTokens: 700,
      validate: (raw) => validateProjectStep(raw, opts.tailoring, opts.analysis, proj.id),
    });

    let applied: { description: string; sourceFactIds: string[] } | null = null;
    if (result.ok) {
      applied = {
        description: result.data.description,
        sourceFactIds: result.data.sourceFactIds,
      };
      lastUsage = result.aiUsage;
    } else {
      applied =
        coerceProjectStep(result.lastRaw, opts.tailoring, opts.analysis, proj.id) ??
        salvageProjectStep(result.lastRaw, opts.tailoring, opts.analysis, proj.id) ??
        forceApplyProjectFromAi(result.lastRaw, opts.tailoring, opts.analysis, proj.id);
      lastUsage = result.aiUsage;
    }

    if (applied && !isFallbackProject(applied, opts.tailoring, proj.id)) {
      const idx = projects.findIndex((p) => p.projectId === proj.id);
      const next = { projectId: proj.id, ...applied };
      if (idx >= 0) projects[idx] = next;
      else projects.push(next);
      projectsChanged = true;
      warnings = warnings.filter((w) => !w.includes(`Kept original description for ${proj.name}`));
      if (previous.projectAiSuggestions?.[proj.id]) {
        const nextSuggestions = { ...previous.projectAiSuggestions };
        delete nextSuggestions[proj.id];
        previous = { ...previous, projectAiSuggestions: nextSuggestions };
      }
    }
    logInfo("unified_retry_project", { project: proj.name, applied: Boolean(applied) });
  }

  if (projectsChanged) {
    previous = { ...previous, projects };
    warnings.push("Projects: AI copy adjusted to fit guardrails (still tailored).");
  }

  return { previous, warnings, aiUsage: lastUsage };
}
