import "server-only";
import type { ChatMessage } from "@/lib/ai/provider-types";
import type { AiProviderChoice, AiProviderId } from "@/lib/ai/provider-types";
import type { ValidationIssue } from "@/lib/server/resume/validate-tailoring";
import { runAgentStructuredCall, type StructuredCallResult } from "@/lib/server/ai/agent/executor";
import type { AgentBudget, AgentTrace, AiCallKind } from "@/lib/server/ai/agent/types";

export type TailorAiOptions = {
  provider?: AiProviderChoice;
  allowProviderFallback?: boolean;
  providerModels?: Partial<Record<AiProviderId, string>>;
  /** When true, server picks models using policy + health + telemetry + quota. */
  agentMode?: boolean;
  agentTrace?: AgentTrace;
  agentBudget?: AgentBudget;
};

export type { StructuredCallResult };

export async function runStructuredAiCall<T>(opts: {
  callKind?: AiCallKind;
  ai: TailorAiOptions;
  messages: ChatMessage[];
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; issues: ValidationIssue[] };
  fixHint?: string;
}): Promise<StructuredCallResult<T>> {
  return runAgentStructuredCall({
    callKind: opts.callKind ?? "tailor.section.summary",
    ai: opts.ai,
    messages: opts.messages,
    jsonSchema: opts.jsonSchema,
    maxTokens: opts.maxTokens,
    validate: opts.validate,
    fixHint: opts.fixHint,
    maxFixLoops: 2,
  });
}
