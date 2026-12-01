import "server-only";
import { isProviderCoolingDown, markProviderCooldown } from "@/lib/ai/cooldown";
import { isRetryableError, pickNextProvider, shouldStopAttempts } from "@/lib/ai/orchestrator-logic";
import {
  aiCallMaxElapsedMs,
  readProviderEnv,
  resolveAllowProviderFallback,
  resolveProviderChain,
} from "@/lib/ai/provider-config";
import { sanitizeOpenRouterModel, sanitizeProviderModel } from "@/lib/ai/provider-models";
import type { AiProviderChoice, AiProviderId, ChatMessage } from "@/lib/ai/provider-types";
import { AiProviderError } from "@/lib/ai/provider-types";
import type { z } from "zod";
import { AiUsageSchema } from "@/lib/schemas/tailoring";

type AiUsage = z.infer<typeof AiUsageSchema>;
import { buildProviderRegistry } from "@/lib/server/ai/registry";
import type { ValidationIssue } from "@/lib/server/resume/validate-tailoring";

export type TailorAiOptions = {
  provider?: AiProviderChoice;
  allowProviderFallback?: boolean;
  providerModels?: Partial<Record<AiProviderId, string>>;
};

function resolveModel(
  providerId: AiProviderId,
  providerModels?: Partial<Record<AiProviderId, string>>,
): string {
  const requested = providerModels?.[providerId];
  if (providerId === "openrouter") return sanitizeOpenRouterModel(requested);
  return sanitizeProviderModel(providerId, requested);
}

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

function pickProviderForCall(
  chain: AiProviderId[],
  skip: Set<AiProviderId>,
): AiProviderId | undefined {
  const candidates = chain.filter((id) => !skip.has(id));
  return pickNextProvider(candidates, (id) => isProviderCoolingDown(id));
}

export async function runStructuredAiCall<T>(opts: {
  ai: TailorAiOptions;
  messages: ChatMessage[];
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  validate: (raw: unknown) =>
    | { ok: true; data: T }
    | { ok: false; issues: ValidationIssue[] };
  fixHint?: string;
}): Promise<StructuredCallResult<T>> {
  const cfg = readProviderEnv();
  const chain = resolveProviderChain(
    opts.ai.provider ?? "auto",
    resolveAllowProviderFallback(opts.ai.allowProviderFallback),
    cfg,
  );

  if (!chain.length) {
    return {
      ok: false,
      issues: [{ code: "NO_PROVIDER", message: "No AI provider configured" }],
      message: "No AI provider is configured.",
    };
  }

  const registry = buildProviderRegistry();
  const startedAt = Date.now();
  let attempts = 0;
  let lastIssues: ValidationIssue[] = [];
  let lastMessage: string | undefined;
  let lastRaw: unknown;
  let lastAiUsage: AiUsage | undefined;
  /** Providers that returned unusable JSON for this tailor call — try the next one in the chain. */
  const validationExhausted = new Set<AiProviderId>();

  const baseMessages = opts.fixHint
    ? [
        ...opts.messages,
        { role: "user" as const, content: `Fix validation errors:\n${opts.fixHint}` },
      ]
    : opts.messages;

  const allowFallback = resolveAllowProviderFallback(opts.ai.allowProviderFallback);
  const maxAttempts = allowFallback ? Math.max(cfg.maxAttempts, chain.length * 3) : cfg.maxAttempts;
  const maxElapsedMs = aiCallMaxElapsedMs(cfg, chain.length, allowFallback);

  while (!shouldStopAttempts(attempts, maxAttempts, startedAt, maxElapsedMs)) {
    const id = pickProviderForCall(chain, validationExhausted);
    if (!id) break;

    const provider = registry.get(id);
    if (!provider) {
      validationExhausted.add(id);
      continue;
    }
    const model = resolveModel(id, opts.ai.providerModels);
    const usedProviderFallback = id !== chain[0];

    attempts += 1;
    try {
      const { raw } = await provider.completeStructured({
        messages: baseMessages,
        jsonSchema: opts.jsonSchema,
        maxTokens: opts.maxTokens,
        model,
      });
      lastRaw = raw;
      lastAiUsage = {
        provider: provider.meta.id,
        providerLabel: provider.meta.label,
        model,
        usedProviderFallback,
      };

      let result = opts.validate(raw);
      for (let fix = 0; !result.ok && fix < 2; fix++) {
        lastIssues = result.issues;
        const hint = result.issues.map((x) => `${x.code}: ${x.message}`).join("\n");
        if (shouldStopAttempts(attempts, maxAttempts, startedAt, maxElapsedMs)) break;
        attempts += 1;
        const { raw: raw2 } = await provider.completeStructured({
          messages: [
            ...opts.messages,
            { role: "user", content: `Fix validation errors:\n${hint}` },
          ],
          jsonSchema: opts.jsonSchema,
          maxTokens: opts.maxTokens,
          model,
        });
        lastRaw = raw2;
        result = opts.validate(raw2);
      }

      if (result.ok) {
        return {
          ok: true,
          data: result.data,
          aiUsage: {
            provider: provider.meta.id,
            providerLabel: provider.meta.label,
            model,
            usedProviderFallback,
          },
        };
      }

      lastIssues = result.issues;
      validationExhausted.add(id);
      continue;
    } catch (e) {
      const err =
        e instanceof AiProviderError
          ? e
          : new AiProviderError("AI call failed", "API", undefined, id);
      lastMessage = err.message;
      if (err.code === "RATE_LIMIT") {
        markProviderCooldown(id, err.retryAfterSec ?? 30);
      }
      // Transient errors may succeed on another provider; rate limits skip via cooldown.
      if (err.code === "RATE_LIMIT" || isRetryableError(err)) {
        continue;
      }
      validationExhausted.add(id);
      continue;
    }
  }

  return {
    ok: false,
    issues: lastIssues,
    message: lastMessage ?? lastIssues[0]?.message,
    lastRaw,
    aiUsage: lastAiUsage,
  };
}