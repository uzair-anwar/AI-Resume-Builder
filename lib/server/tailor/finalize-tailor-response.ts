import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { JobAnalysis, TailorResponse } from "@/lib/schemas/tailoring";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import { RESUME_MAX_PROJECTS } from "@/lib/resume/layout/constants";
import { fitResumeViewToOnePage } from "@/lib/resume/layout/fit-one-page";
import { attachAtsScorecard } from "@/lib/server/ats/ats-score";
import { finalizeResumeHeadline } from "@/lib/server/ats/headline-align";
import { applyPhraseCoverage } from "@/lib/server/ats/phrase-coverage";
import { detectRoleFamily } from "@/lib/server/ats/role-families";
import { assembleResumeView, buildChanges } from "@/lib/server/resume/assemble-resume";
import { polishTailoringResult } from "@/lib/server/resume/polish-resume-copy";
import { repairTailoring } from "@/lib/server/resume/validate-tailoring";
import { buildTailorReviewItems } from "@/lib/server/tailor/build-tailor-review-items";
import { limitTailoringProjects, selectedProjectLabel } from "@/lib/server/tailor/project-select";
import { previousToTailoringResult } from "@/lib/server/tailor/tailor-steps/previous-to-tailoring-result";
import { normalizeTypography as nt } from "@/lib/shared/text-normalize";

export type FinalizeTailorInput = {
  /** Full profile (for changes baseline, project count message). */
  resume: MasterResume;
  workingResume: MasterResume;
  tailoring: MasterResume;
  analysis: JobAnalysis;
  jobText: string;
  previous: TailorStepPrevious;
  stepWarnings: string[];
  aiUsage?: TailorResponse["aiUsage"];
  usedFallback?: boolean;
};

export function finalizeTailorResponse(input: FinalizeTailorInput): TailorResponse {
  const {
    resume,
    workingResume,
    tailoring,
    analysis,
    jobText,
    previous,
    stepWarnings,
    aiUsage,
    usedFallback,
  } = input;

  const raw = previousToTailoringResult(previous, tailoring);
  const cleaned = {
    ...raw,
    headline: nt(raw.headline),
    summary: nt(raw.summary),
    experience: raw.experience.map((e) => ({
      ...e,
      bullets: e.bullets.map((b) => ({ ...b, text: nt(b.text) })),
    })),
    projects: raw.projects.map((p) => ({ ...p, description: nt(p.description) })),
  };
  const family = detectRoleFamily(jobText);
  const repaired = repairTailoring(
    limitTailoringProjects(cleaned, tailoring, analysis),
    tailoring,
    analysis,
  );
  const data = polishTailoringResult(
    applyPhraseCoverage(
      {
        ...repaired.data,
        headline: finalizeResumeHeadline(
          repaired.data.headline,
          analysis,
          workingResume,
          family,
          jobText,
        ),
      },
      workingResume,
      analysis,
    ),
    workingResume,
  );
  const report = repaired.report;

  let resumeView = assembleResumeView(tailoring, data);
  resumeView = fitResumeViewToOnePage(resumeView, analysis);
  const scoredAnalysis = attachAtsScorecard(analysis, workingResume, resumeView);

  const mergedWarnings = [
    ...Array.from(new Set(stepWarnings)),
    ...(resume.projects.length > RESUME_MAX_PROJECTS && analysis.selectedProjectIds?.length
      ? [
          `Projects on this resume (JD fit): ${selectedProjectLabel(workingResume, analysis.selectedProjectIds)}.`,
        ]
      : []),
    ...(report.count
      ? [`Layout guardrails adjusted ${report.count} item(s) to fit the one-page template.`]
      : []),
  ];
  const changes = buildChanges(resume, data);

  return {
    resume: resumeView,
    analysis: scoredAnalysis,
    changes,
    reviewItems: buildTailorReviewItems(resume, mergedWarnings, changes, previous),
    warnings: mergedWarnings,
    usedFallback,
    aiUsage,
  };
}
