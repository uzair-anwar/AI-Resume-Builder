import { z } from "zod";

export const ProviderHealthSchema = z.object({
  id: z.enum(["groq", "openrouter", "gemini", "cloudflare"]),
  label: z.string(),
  status: z.enum(["ready", "cooldown", "unconfigured"]),
  cooldownSecRemaining: z.number(),
  lastErrorCode: z.string().optional(),
});

export const AggregateStatSchema = z.object({
  callKind: z.string(),
  provider: z.enum(["groq", "openrouter", "gemini", "cloudflare"]),
  model: z.string(),
  attempts: z.number(),
  passRate: z.number(),
  medianMs: z.number(),
});

export const AiStatusResponseSchema = z.object({
  health: z.array(ProviderHealthSchema),
  quotas: z.object({
    groq: z
      .record(
        z.string(),
        z.object({
          requestsRemaining: z.number().optional(),
          tokensRemaining: z.number().optional(),
          requestsLimit: z.number().optional(),
          tokensLimit: z.number().optional(),
          updatedAt: z.number(),
        }),
      )
      .optional(),
    openrouter: z
      .object({
        limitRemainingUsd: z.number().nullable().optional(),
        limitUsd: z.number().nullable().optional(),
        limitReset: z.string().nullable().optional(),
        isFreeTier: z.boolean().optional(),
        updatedAt: z.number(),
      })
      .optional(),
  }),
  stats: z.array(AggregateStatSchema),
  recommendations: z.object({
    tailorUnified: z.string().optional(),
    tailorSection: z.string().optional(),
    coverLetter: z.string().optional(),
  }),
  geminiWarning: z.string().optional(),
});

export type AiStatusResponse = z.infer<typeof AiStatusResponseSchema>;

export const AgentStepSchema = z.object({
  at: z.number(),
  callKind: z.string(),
  provider: z.enum(["groq", "openrouter", "gemini", "cloudflare"]),
  model: z.string(),
  ms: z.number(),
  ok: z.boolean(),
  validationOk: z.boolean().optional(),
  reason: z.string().optional(),
  detail: z.string().optional(),
  issueCodes: z.array(z.string()).optional(),
});

export const AgentTraceSchema = z.object({
  agentMode: z.boolean(),
  steps: z.array(AgentStepSchema),
  recommendation: z.string().optional(),
});

export type AgentTrace = z.infer<typeof AgentTraceSchema>;
