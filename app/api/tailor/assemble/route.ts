import { NextResponse } from "next/server";
import { z } from "zod";
import { TailorStepPreviousSchema } from "@/lib/schemas/tailoring-steps";
import { mergeProfileOverride } from "@/lib/server/resume/master-resume";
import { loadMaster } from "@/lib/server/resume/registry";
import { withMaster } from "@/lib/server/layout-context";
import { RESUME_MAX_PROJECTS } from "@/lib/resume/layout/constants";
import { limitTailoringProjects, selectedProjectLabel } from "@/lib/server/tailor/project-select";
import { prepareTailoringWorkspace } from "@/lib/server/tailor/tailoring-workspace";
import { assembleResumeView, buildChanges } from "@/lib/server/resume/assemble-resume";
import { attachAtsScorecard } from "@/lib/server/ats/ats-score";
import { normalizeTypography as nt } from "@/lib/shared/text-normalize";
import { applyPhraseCoverage } from "@/lib/server/ats/phrase-coverage";
import { fitResumeViewToOnePage } from "@/lib/resume/layout/fit-one-page";
import { finalizeResumeHeadline } from "@/lib/server/ats/headline-align";
import { detectRoleFamily } from "@/lib/server/ats/role-families";
import { polishTailoringResult } from "@/lib/server/resume/polish-resume-copy";
import { repairTailoring } from "@/lib/server/resume/validate-tailoring";
import { stagedToTailoringResult } from "@/lib/server/tailor/tailor-steps/run-step";
import { buildTailorReviewItems } from "@/lib/server/tailor/build-tailor-review-items";
import { PRIVATE_HEADERS } from "@/lib/shared/api-headers";
import type { ProfileOverride } from "@/lib/schemas/profile";

const BodySchema = z.object({
  jobDescription: z.string().min(50),
  previous: TailorStepPreviousSchema,
  profileOverride: z.record(z.string(), z.unknown()).optional(),
  masterId: z.string().optional(),
  warnings: z.array(z.string()).optional(),
  aiUsage: z
    .object({
      provider: z.enum(["groq", "openrouter", "gemini", "cloudflare"]),
      providerLabel: z.string(),
      model: z.string(),
      usedProviderFallback: z.boolean().optional(),
    })
    .optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request" },
      { status: 400, headers: PRIVATE_HEADERS },
    );
  }

  return withMaster(parsed.data.masterId, async () => {
    const base = loadMaster(parsed.data.masterId);
    const override = parsed.data.profileOverride as ProfileOverride | undefined;
    const resume = mergeProfileOverride(base, override ?? null);
    const {
      master: workingResume,
      tailoring,
      analysis,
    } = prepareTailoringWorkspace(resume, parsed.data.jobDescription);
    const raw = stagedToTailoringResult(parsed.data.previous, tailoring);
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
    const repaired = repairTailoring(
      limitTailoringProjects(cleaned, tailoring, analysis),
      tailoring,
      analysis,
    );
    const family = detectRoleFamily(parsed.data.jobDescription);
    const data = polishTailoringResult(
      applyPhraseCoverage(
        {
          ...repaired.data,
          headline: finalizeResumeHeadline(
            repaired.data.headline,
            analysis,
            workingResume,
            family,
            parsed.data.jobDescription,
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
      ...(parsed.data.warnings ?? []),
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

    return NextResponse.json(
      {
        resume: resumeView,
        analysis: scoredAnalysis,
        changes,
        reviewItems: buildTailorReviewItems(resume, mergedWarnings, changes, parsed.data.previous),
        warnings: mergedWarnings,
        aiUsage: parsed.data.aiUsage,
      },
      { headers: PRIVATE_HEADERS },
    );
  });
}
