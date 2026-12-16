import "server-only";
import {
  listConfiguredProviders,
  readProviderEnv,
  resolveProviderChain,
  resolveAllowProviderFallback,
} from "@/lib/ai/provider-config";
import { sanitizeOpenRouterModel, sanitizeProviderModel } from "@/lib/ai/provider-models";
import type { AiProviderChoice, AiProviderId } from "@/lib/ai/provider-types";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";
import { escalateTier, policyCandidates } from "./policy";
import { healthPenalty } from "./health";
import { quotaPenalty } from "./quota/index";
import { statsBonus } from "./telemetry";
import type { AiCallKind, RoutingDecision } from "./types";

function configuredSet(): Set<AiProviderId> {
  const cfg = readProviderEnv();
  return new Set(listConfiguredProviders(cfg).map((p) => p.id));
}

function manualPick(kind: AiCallKind, ai: TailorAiOptions): RoutingDecision | null {
  const choice = ai.provider ?? "auto";
  if (choice === "auto") return null;
  const model = sanitizeProviderModel(
    choice,
    choice === "openrouter"
      ? sanitizeOpenRouterModel(ai.providerModels?.[choice])
      : ai.providerModels?.[choice],
  );
  return {
    provider: choice,
    model,
    reason: "Manual provider and model from UI",
    score: 0,
  };
}

export function recommendForCallKind(
  kind: AiCallKind,
  ai: TailorAiOptions,
): RoutingDecision | null {
  if (!ai.agentMode) return null;
  const configured = configuredSet();
  const candidates = policyCandidates(kind, configured);
  if (!candidates.length) return null;

  let best: RoutingDecision | null = null;
  for (const tier of candidates) {
    if (!configured.has(tier.provider)) continue;
    const score =
      tier.priority +
      statsBonus(kind, tier.provider, tier.model) -
      healthPenalty(tier.provider) -
      quotaPenalty(tier.provider, tier.model);
    const decision: RoutingDecision = {
      provider: tier.provider,
      model: tier.model,
      reason: `Policy tier + learned stats for ${kind}`,
      score,
    };
    if (!best || decision.score > best.score) best = decision;
  }
  return best;
}

export function pickRouting(
  kind: AiCallKind,
  ai: TailorAiOptions,
  chainIndex: number,
): RoutingDecision {
  const configured = configuredSet();
  const cfg = readProviderEnv();
  const chain = resolveProviderChain(
    ai.provider ?? "auto",
    resolveAllowProviderFallback(ai.allowProviderFallback),
    cfg,
  );
  const chainProvider = chain[chainIndex];
  if (!chainProvider) {
    const fallback = policyCandidates(kind, configured)[0];
    if (!fallback) {
      return {
        provider: "groq",
        model: "openai/gpt-oss-20b",
        reason: "No provider configured",
        score: 0,
      };
    }
    return {
      provider: fallback.provider,
      model: fallback.model,
      reason: "Policy fallback",
      score: fallback.priority,
    };
  }

  if (!ai.agentMode) {
    const model =
      chainProvider === "openrouter"
        ? sanitizeOpenRouterModel(ai.providerModels?.[chainProvider])
        : sanitizeProviderModel(chainProvider, ai.providerModels?.[chainProvider]);
    return {
      provider: chainProvider,
      model,
      reason: chainIndex === 0 ? "UI selection" : "Provider fallback chain",
      score: 0,
    };
  }

  const agentRec = recommendForCallKind(kind, ai);
  if (chainIndex === 0 && agentRec && (!chain[0] || agentRec.provider === chain[0])) {
    return agentRec;
  }

  const forProvider = policyCandidates(kind, configured).find((c) => c.provider === chainProvider);
  const model =
    forProvider?.model ??
    (chainProvider === "openrouter"
      ? sanitizeOpenRouterModel(ai.providerModels?.[chainProvider])
      : sanitizeProviderModel(chainProvider, ai.providerModels?.[chainProvider]));

  return {
    provider: chainProvider,
    model,
    reason: chainIndex === 0 ? "Agent pick on primary provider" : "Fallback provider from chain",
    score: forProvider?.priority ?? 0,
  };
}

export function pickManualOrAgent(kind: AiCallKind, ai: TailorAiOptions): RoutingDecision {
  if (!ai.agentMode) {
    const manual = manualPick(kind, ai);
    if (manual) return manual;
    return pickRouting(kind, ai, 0);
  }
  const rec = recommendForCallKind(kind, ai);
  if (rec && (ai.provider ?? "auto") === "auto") return rec;
  return pickRouting(kind, ai, 0);
}

export function recommendationLabel(
  kind: AiCallKind,
  choice: AiProviderChoice,
): string | undefined {
  const ai: TailorAiOptions = { provider: choice, agentMode: true };
  const rec = recommendForCallKind(kind, ai);
  if (!rec) return undefined;
  return `${rec.provider} · ${rec.model.split("/").pop() ?? rec.model}`;
}

export function escalateRouting(
  kind: AiCallKind,
  current: { provider: AiProviderId; model: string },
  ai: TailorAiOptions,
): RoutingDecision | null {
  if (!ai.agentMode) return null;
  const configured = configuredSet();
  const next = escalateTier(kind, current, configured);
  if (!next) return null;
  return {
    provider: next.provider,
    model: next.model,
    reason: `Escalated after validation failure (${current.model})`,
    score: next.priority,
  };
}
