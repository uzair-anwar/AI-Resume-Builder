import "server-only";
import type { AiProviderId } from "@/lib/ai/provider-types";
import type { AiErrorCode } from "@/lib/ai/provider-types";

export const AI_CALL_KINDS = [
  "tailor.unified",
  "tailor.unified_fix",
  "tailor.section.summary",
  "tailor.section.experience",
  "tailor.section.project",
  "cover_letter",
  "outreach_email",
  "application_answer",
] as const;

export type AiCallKind = (typeof AI_CALL_KINDS)[number];

export type RoutingDecision = {
  provider: AiProviderId;
  model: string;
  reason: string;
  score: number;
};

export type AgentBudget = {
  maxCalls: number;
  maxWallMs: number;
  startedAt: number;
  callsUsed: number;
};

export const DEFAULT_TAILOR_AGENT_BUDGET: AgentBudget = {
  maxCalls: 14,
  maxWallMs: 300_000,
  startedAt: 0,
  callsUsed: 0,
};

export type AgentStep = {
  at: number;
  callKind: AiCallKind;
  provider: AiProviderId;
  model: string;
  ms: number;
  ok: boolean;
  validationOk?: boolean;
  reason?: string;
  detail?: string;
  issueCodes?: string[];
};

export type AgentTrace = {
  agentMode: boolean;
  steps: AgentStep[];
  recommendation?: string;
};

export type CallOutcomeRecord = {
  ts: number;
  callKind: AiCallKind;
  provider: AiProviderId;
  model: string;
  ms: number;
  ok: boolean;
  validationOk: boolean;
  issueCodes: string[];
  errorCode?: AiErrorCode;
};
