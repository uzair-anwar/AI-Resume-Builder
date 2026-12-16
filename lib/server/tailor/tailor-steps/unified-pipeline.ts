import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import { finalizeTailorResponse } from "@/lib/server/tailor/finalize-tailor-response";
import { prepareTailoringWorkspace } from "@/lib/server/tailor/tailoring-workspace";
import { runUnifiedTailorCall } from "@/lib/server/tailor/tailor-steps/run-unified-tailor-call";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";
import { deterministicTailor } from "@/lib/server/tailor/deterministic-tailor";
import { logInfo } from "@/lib/server/log";

export async function runUnifiedTailorPipeline(
  resume: MasterResume,
  jobText: string,
  ai: TailorAiOptions = {},
): Promise<TailorResponse> {
  const started = Date.now();
  logInfo("unified_tailor_start", {
    provider: ai.provider ?? "auto",
    agentMode: ai.agentMode !== false,
  });

  const { master: workingResume, tailoring, analysis } = prepareTailoringWorkspace(resume, jobText);
  const stepWarnings: string[] = [];

  const call = await runUnifiedTailorCall(tailoring, jobText, analysis, ai);
  stepWarnings.push(...call.warnings);
  if (call.usedFixPass) {
    stepWarnings.push("Applied a correction pass after the first AI response.");
  }

  const result = finalizeTailorResponse({
    resume,
    workingResume,
    tailoring,
    analysis,
    jobText,
    previous: call.previous,
    stepWarnings,
    aiUsage: call.aiUsage,
    usedFallback: stepWarnings.some((w) =>
      /Kept original|unavailable|AI reorder unavailable/i.test(w),
    ),
  });

  const card = result.analysis.atsScorecard;
  logInfo("unified_tailor_done", {
    ms: Date.now() - started,
    fixPass: call.usedFixPass,
    atsBaseline: card?.baselineScore ?? 0,
    atsTailored: card?.tailoredScore ?? 0,
    wovenTerms: card?.wovenTerms?.length ?? 0,
    agentSteps: ai.agentTrace?.steps.length ?? 0,
  });
  if (ai.agentTrace) {
    result.agentTrace = ai.agentTrace;
  }
  return result;
}

export async function tailorResumeUnifiedOrFallback(
  resume: MasterResume,
  jobText: string,
  ai: TailorAiOptions,
): Promise<TailorResponse> {
  try {
    return await runUnifiedTailorPipeline(resume, jobText, ai);
  } catch (e) {
    const fb = deterministicTailor(resume, jobText);
    fb.warnings.push(e instanceof Error ? e.message : "Unified tailoring failed");
    return fb;
  }
}
