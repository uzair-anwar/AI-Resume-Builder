import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import {
  readProviderEnv,
  resolveAllowProviderFallback,
  resolveProviderChain,
} from "@/lib/ai/provider-config";
import { deterministicTailor } from "./deterministic-tailor";
import { tailorResumeUnifiedOrFallback } from "./tailor-steps/unified-pipeline";
import type { TailorAiOptions } from "./tailor-steps/run-ai-structured";
import { prepareTailorAgent } from "./tailor-steps/tailor-agent";

export type { TailorAiOptions };

export async function tailorResume(
  resume: MasterResume,
  jobText: string,
  ai: TailorAiOptions = {},
): Promise<TailorResponse> {
  const cfg = readProviderEnv();
  const chain = resolveProviderChain(
    ai.provider ?? "auto",
    resolveAllowProviderFallback(ai.allowProviderFallback),
    cfg,
  );

  if (!chain.length) {
    const fb = deterministicTailor(resume, jobText);
    fb.warnings.push(
      "No AI provider is configured for this request. Check server environment variables.",
    );
    return fb;
  }

  const agentMode = ai.agentMode !== false;
  const prepared = prepareTailorAgent(
    {
      ...ai,
      /** Business default: agent owns provider + model when Smart routing is on. */
      provider: agentMode ? "auto" : ai.provider,
    },
    agentMode,
  );
  return tailorResumeUnifiedOrFallback(resume, jobText, prepared);
}
