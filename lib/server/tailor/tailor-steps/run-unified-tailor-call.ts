import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import type { TailorStepPrevious } from "@/lib/schemas/tailoring-steps";
import { detectRoleFamily } from "@/lib/server/ats/role-families";
import { logInfo } from "@/lib/server/log";
import {
  coerceUnifiedTailorToPrevious,
  unifiedResponseToPrevious,
  validateUnifiedTailor,
} from "@/lib/server/tailor/validate-unified-tailor";
import {
  unifiedTailorSystemPrompt,
  unifiedTailorUserPrompt,
} from "@/lib/server/tailor/prompts-unified";
import { buildUnifiedTailorJsonSchema } from "@/lib/server/tailor/unified-tailor-schema";
import { UNIFIED_TAILOR_MAX_TOKENS } from "@/lib/server/tailor/tailor-unified-config";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";
import { retryFailedTailorSections } from "@/lib/server/tailor/tailor-steps/retry-failed-sections";
import { runUnifiedStructuredAiCall } from "@/lib/server/tailor/tailor-steps/run-unified-structured-ai";

export type UnifiedTailorCallResult = {
  previous: TailorStepPrevious;
  warnings: string[];
  aiUsage?: import("@/lib/schemas/tailoring").TailorResponse["aiUsage"];
  usedFixPass: boolean;
};

export async function runUnifiedTailorCall(
  tailoring: MasterResume,
  jobText: string,
  analysis: JobAnalysis,
  ai: TailorAiOptions,
): Promise<UnifiedTailorCallResult> {
  const family = detectRoleFamily(jobText);
  const jsonSchema = buildUnifiedTailorJsonSchema(tailoring);
  const messages = [
    { role: "system" as const, content: unifiedTailorSystemPrompt() },
    {
      role: "user" as const,
      content: unifiedTailorUserPrompt(jobText, tailoring, analysis, family),
    },
  ];

  const started = Date.now();
  const primary = await runUnifiedStructuredAiCall({
    ai,
    messages,
    jsonSchema,
    maxTokens: UNIFIED_TAILOR_MAX_TOKENS,
    validate: (raw) => validateUnifiedTailor(raw, tailoring, analysis, family),
  });

  logInfo("unified_tailor_primary_done", { ms: Date.now() - started, ok: primary.ok });

  let usedFixPass = false;
  let result = primary;

  if (!result.ok && result.issues.length > 0 && result.lastRaw) {
    const hint = result.issues.map((x) => `${x.code}: ${x.message}`).join("\n");
    usedFixPass = true;
    logInfo("unified_tailor_fix_start", { issueCount: result.issues.length });
    result = await runUnifiedStructuredAiCall({
      ai,
      messages,
      jsonSchema,
      maxTokens: UNIFIED_TAILOR_MAX_TOKENS,
      validate: (raw) => validateUnifiedTailor(raw, tailoring, analysis, family),
      fixHint: hint,
      callKind: "tailor.unified_fix",
    });
    logInfo("unified_tailor_fix_done", { ok: result.ok });
  }

  if (result.ok) {
    return {
      previous: unifiedResponseToPrevious(result.data),
      warnings: [],
      aiUsage: result.aiUsage,
      usedFixPass,
    };
  }

  const coerced = coerceUnifiedTailorToPrevious(result.lastRaw, tailoring, analysis, family);

  const retried = await retryFailedTailorSections({
    tailoring,
    jobText,
    analysis,
    family,
    ai,
    previous: coerced.previous,
    warnings: coerced.warnings,
  });

  return {
    previous: retried.previous,
    warnings: retried.warnings,
    aiUsage: retried.aiUsage ?? result.aiUsage,
    usedFixPass,
  };
}
