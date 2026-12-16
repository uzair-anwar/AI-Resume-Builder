import "server-only";
import { isProviderCoolingDown, markProviderCooldown } from "@/lib/ai/cooldown";
import {
  isRetryableError,
  pickNextProvider,
  shouldStopAttempts,
} from "@/lib/ai/orchestrator-logic";
import {
  aiCallMaxElapsedMs,
  readProviderEnv,
  resolveAllowProviderFallback,
  resolveProviderChain,
} from "@/lib/ai/provider-config";
import type { ChatMessage } from "@/lib/ai/provider-types";
import { AiProviderError, type AiProviderId } from "@/lib/ai/provider-types";
import type { z } from "zod";
import { AiUsageSchema } from "@/lib/schemas/tailoring";
import type { ValidationIssue } from "@/lib/server/resume/validate-tailoring";
import { buildProviderRegistry } from "@/lib/server/ai/registry";
import type { TailorAiOptions } from "@/lib/server/tailor/tailor-steps/run-ai-structured";
import { markProviderOutcome } from "./health";
import { escalateRouting, pickRouting } from "./router";
import { ingestResponseQuota } from "./quota/index";
import { recordCallOutcome } from "./telemetry";
import type { AgentBudget, AgentStep, AgentTrace, AiCallKind } from "./types";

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

export type AgentStructuredCallOpts<T> = {
  callKind: AiCallKind;
  ai: TailorAiOptions;
  messages: ChatMessage[];
  jsonSchema: Record<string, unknown>;
  maxTokens: number;
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; issues: ValidationIssue[] };
  fixHint?: string;
  /** Unified tailor: stop after first JSON+validation fail (keep lastRaw), do not try next provider. */
  unifiedValidationStop?: boolean;
  maxFixLoops?: number;
  httpTimeoutMs?: number;
  maxAttempts?: number;
  maxElapsedMs?: number;
  budget?: AgentBudget;
  restrictedChain?: AiProviderId[];
};

function pushTrace(ai: TailorAiOptions, step: AgentStep): void {
  if (!ai.agentTrace) return;
  ai.agentTrace.steps.push(step);
}

function budgetOk(budget?: AgentBudget): boolean {
  if (!budget) return true;
  if (budget.callsUsed >= budget.maxCalls) return false;
  if (Date.now() - budget.startedAt >= budget.maxWallMs) return false;
  return true;
}

function bumpBudget(budget?: AgentBudget): void {
  if (budget) budget.callsUsed += 1;
}

export async function runAgentStructuredCall<T>(
  opts: AgentStructuredCallOpts<T>,
): Promise<StructuredCallResult<T>> {
  const cfg = readProviderEnv();
  const allowFallback = resolveAllowProviderFallback(opts.ai.allowProviderFallback);
  const chain =
    opts.restrictedChain ?? resolveProviderChain(opts.ai.provider ?? "auto", allowFallback, cfg);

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
  const validationExhausted = new Set<AiProviderId>();
  const maxFixLoops = opts.maxFixLoops ?? 2;
  const maxAttempts =
    opts.maxAttempts ??
    (allowFallback ? Math.max(cfg.maxAttempts, chain.length * 3) : cfg.maxAttempts);
  const maxElapsedMs = opts.maxElapsedMs ?? aiCallMaxElapsedMs(cfg, chain.length, allowFallback);

  const baseMessages = opts.fixHint
    ? [
        ...opts.messages,
        { role: "user" as const, content: `Fix validation errors:\n${opts.fixHint}` },
      ]
    : opts.messages;

  let agentEscalations = 0;
  let forcedRouting: ReturnType<typeof pickRouting> | null = null;

  const pickProviderForCall = (): AiProviderId | undefined => {
    const candidates = chain.filter((pid) => !validationExhausted.has(pid));
    return pickNextProvider(candidates, (pid) => isProviderCoolingDown(pid));
  };

  while (!shouldStopAttempts(attempts, maxAttempts, startedAt, maxElapsedMs)) {
    if (!budgetOk(opts.budget)) break;

    const id = pickProviderForCall();
    if (!id) break;

    const routing =
      forcedRouting ?? pickRouting(opts.callKind, opts.ai, Math.max(0, chain.indexOf(id)));
    forcedRouting = null;

    const provider = registry.get(id);
    if (!provider) {
      validationExhausted.add(id);
      continue;
    }

    const model = routing.provider === id ? routing.model : routing.model;
    const usedProviderFallback = routing.provider !== chain[0];
    const callStarted = Date.now();
    attempts += 1;
    bumpBudget(opts.budget);

    try {
      const { raw, responseHeaders } = await provider.completeStructured({
        messages: baseMessages,
        jsonSchema: opts.jsonSchema,
        maxTokens: opts.maxTokens,
        model,
        httpTimeoutMs: opts.httpTimeoutMs,
      });
      if (responseHeaders) {
        ingestResponseQuota(provider.meta.id, model, responseHeaders);
      }
      lastRaw = raw;
      lastAiUsage = {
        provider: provider.meta.id,
        providerLabel: provider.meta.label,
        model,
        usedProviderFallback,
      };

      let result = opts.validate(raw);
      const issueCodes = () => (result.ok ? [] : result.issues.map((i) => i.code));

      for (let fix = 0; !result.ok && fix < maxFixLoops; fix++) {
        lastIssues = result.issues;
        if (!budgetOk(opts.budget)) break;
        const hint = result.issues.map((x) => `${x.code}: ${x.message}`).join("\n");
        attempts += 1;
        bumpBudget(opts.budget);
        const { raw: raw2, responseHeaders: h2 } = await provider.completeStructured({
          messages: [
            ...opts.messages,
            { role: "user", content: `Fix validation errors:\n${hint}` },
          ],
          jsonSchema: opts.jsonSchema,
          maxTokens: opts.maxTokens,
          model,
          httpTimeoutMs: opts.httpTimeoutMs,
        });
        if (h2) ingestResponseQuota(provider.meta.id, model, h2);
        lastRaw = raw2;
        result = opts.validate(raw2);
      }

      const ms = Date.now() - callStarted;
      const validationOk = result.ok;
      recordCallOutcome({
        ts: Date.now(),
        callKind: opts.callKind,
        provider: provider.meta.id,
        model,
        ms,
        ok: validationOk,
        validationOk,
        issueCodes: issueCodes(),
      });
      pushTrace(opts.ai, {
        at: Date.now(),
        callKind: opts.callKind,
        provider: provider.meta.id,
        model,
        ms,
        ok: validationOk,
        validationOk,
        reason: routing.reason,
        issueCodes: issueCodes(),
      });
      markProviderOutcome(provider.meta.id, validationOk);

      if (result.ok) {
        return {
          ok: true,
          data: result.data,
          aiUsage: lastAiUsage,
        };
      }

      lastIssues = result.issues;

      if (opts.unifiedValidationStop && lastRaw) {
        return {
          ok: false,
          issues: lastIssues,
          lastRaw,
          aiUsage: lastAiUsage,
        };
      }

      if (opts.ai.agentMode && agentEscalations < 1) {
        const escalated = escalateRouting(opts.callKind, { provider: id, model }, opts.ai);
        if (escalated && escalated.model !== model) {
          agentEscalations += 1;
          forcedRouting = escalated;
          pushTrace(opts.ai, {
            at: Date.now(),
            callKind: opts.callKind,
            provider: escalated.provider,
            model: escalated.model,
            ms: 0,
            ok: false,
            reason: escalated.reason,
          });
          continue;
        }
      }

      validationExhausted.add(id);
      continue;
    } catch (e) {
      const ms = Date.now() - callStarted;
      const err =
        e instanceof AiProviderError
          ? e
          : new AiProviderError("AI call failed", "API", undefined, routing.provider);
      lastMessage = err.message;
      recordCallOutcome({
        ts: Date.now(),
        callKind: opts.callKind,
        provider: routing.provider,
        model,
        ms,
        ok: false,
        validationOk: false,
        issueCodes: [],
        errorCode: err.code,
      });
      pushTrace(opts.ai, {
        at: Date.now(),
        callKind: opts.callKind,
        provider: routing.provider,
        model,
        ms,
        ok: false,
        detail: err.message,
        reason: routing.reason,
      });
      markProviderOutcome(routing.provider, false, err.code);
      if (err.code === "RATE_LIMIT") {
        markProviderCooldown(routing.provider, err.retryAfterSec ?? 30);
      }
      if (err.code === "RATE_LIMIT" || isRetryableError(err)) {
        continue;
      }
      validationExhausted.add(routing.provider);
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

export function createAgentTrace(agentMode: boolean): AgentTrace {
  return { agentMode, steps: [] };
}
