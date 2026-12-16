import "server-only";
import type { AiProviderId } from "@/lib/ai/provider-types";

export type GroqQuotaSnapshot = {
  requestsRemaining?: number;
  tokensRemaining?: number;
  requestsLimit?: number;
  tokensLimit?: number;
  updatedAt: number;
};

export type OpenRouterQuotaSnapshot = {
  limitRemainingUsd?: number | null;
  limitUsd?: number | null;
  limitReset?: string | null;
  isFreeTier?: boolean;
  updatedAt: number;
};

export type ProviderQuotaView = {
  groq?: Record<string, GroqQuotaSnapshot>;
  openrouter?: OpenRouterQuotaSnapshot;
};

export type QuotaPressure = {
  provider: AiProviderId;
  score: number;
  label: string;
};
