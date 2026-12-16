import "server-only";
import { createAgentTrace } from "@/lib/server/ai/agent/executor";
import { recommendationLabel } from "@/lib/server/ai/agent/router";
import { DEFAULT_TAILOR_AGENT_BUDGET } from "@/lib/server/ai/agent/types";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";

/** Attach agent trace, budget, and tailor routing hint to AI options. */
export function prepareTailorAgent(ai: TailorAiOptions, agentMode: boolean): TailorAiOptions {
  if (!agentMode) {
    return { ...ai, agentMode: false };
  }
  const trace = createAgentTrace(true);
  const rec = recommendationLabel("tailor.unified", ai.provider ?? "auto");
  if (rec) trace.recommendation = `Unified tailor: ${rec}`;
  return {
    ...ai,
    agentMode: true,
    agentTrace: trace,
    agentBudget: {
      ...DEFAULT_TAILOR_AGENT_BUDGET,
      startedAt: Date.now(),
      callsUsed: 0,
    },
  };
}
