import "server-only";
import {
  readProviderEnv,
  resolveAllowProviderFallback,
  resolveProviderChain,
} from "@/lib/ai/provider-config";
import type { ChatMessage } from "@/lib/ai/provider-types";
import type { z } from "zod";
import { AiUsageSchema } from "@/lib/schemas/tailoring";
import { runWithHttpTimeoutMs } from "@/lib/server/ai/http-timeout-override";
import type { ValidationIssue } from "@/lib/server/resume/validate-tailoring";
import { runAgentStructuredCall } from "@/lib/server/ai/agent/executor";
import {
  UNIFIED_TAILOR_HTTP_TIMEOUT_MS,
  UNIFIED_TAILOR_MAX_ELAPSED_MS,
  UNIFIED_TAILOR_MAX_FIX_LOOPS,
  UNIFIED_TAILOR_MAX_PROVIDERS,
} from "@/lib/server/tailor/tailor-unified-config";
import type { AiProviderId } from "@/lib/ai/provider-types";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";

type AiUsage = z.infer<typeof AiUsageSchema>;

export type StructuredCallResult<T> =
  | {
      ok: true;
      data: T;
      aiUsage: AiUsage;
    }
  | {
      ok: false;
      issues: ValidationIssue[];
      message?: string;
      lastRaw?: unknown;
      aiUsage?: AiUsage;
    };

function capProviderChain(chain: AiProviderId[], allowFallback: boolean): AiProviderId[] {
  if (!allowFallback) return chain.slice(0, 1);
  return chain.slice(0, UNIFIED_TAILOR_MAX_PROVIDERS);
}

export async function runUnifiedStructuredAiCall<T>(opts: {
  ai: TailorAiOptions;
  messages: ChatMessage[];
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; issues: ValidationIssue[] };
  fixHint?: string;
  callKind?: "tailor.unified" | "tailor.unified_fix";
}): Promise<StructuredCallResult<T>> {
  return runWithHttpTimeoutMs(UNIFIED_TAILOR_HTTP_TIMEOUT_MS, async () => {
    const cfg = readProviderEnv();
    const allowFallback = resolveAllowProviderFallback(opts.ai.allowProviderFallback);
    const fullChain = resolveProviderChain(opts.ai.provider ?? "auto", allowFallback, cfg);
    const chain = capProviderChain(fullChain, allowFallback);

    return runAgentStructuredCall({
      callKind: opts.callKind ?? (opts.fixHint ? "tailor.unified_fix" : "tailor.unified"),
      ai: opts.ai,
      messages: opts.messages,
      jsonSchema: opts.jsonSchema,
      maxTokens: opts.maxTokens,
      validate: opts.validate,
      fixHint: opts.fixHint,
      unifiedValidationStop: true,
      maxFixLoops: UNIFIED_TAILOR_MAX_FIX_LOOPS,
      httpTimeoutMs: UNIFIED_TAILOR_HTTP_TIMEOUT_MS,
      maxElapsedMs: UNIFIED_TAILOR_MAX_ELAPSED_MS,
      maxAttempts: allowFallback ? chain.length * 2 : 2,
      budget: opts.ai.agentBudget,
      restrictedChain: chain,
    });
  });
}
