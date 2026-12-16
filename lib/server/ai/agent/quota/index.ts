import "server-only";
import type { AiProviderId } from "@/lib/ai/provider-types";
import { getGroqQuotaByModel, groqQuotaPressure, ingestGroqHeaders } from "./groq";
import {
  getOpenRouterQuotaCached,
  openRouterQuotaPressure,
  refreshOpenRouterQuota,
} from "./openrouter";
import type { ProviderQuotaView } from "./types";

export function ingestResponseQuota(
  providerId: AiProviderId,
  model: string,
  headers: Headers,
): void {
  if (providerId === "groq") ingestGroqHeaders(model, headers);
}

export async function buildProviderQuotaView(): Promise<ProviderQuotaView> {
  await refreshOpenRouterQuota();
  return {
    groq: getGroqQuotaByModel(),
    openrouter: getOpenRouterQuotaCached() ?? undefined,
  };
}

export function quotaPenalty(provider: AiProviderId, model: string): number {
  if (provider === "groq") return groqQuotaPressure(model);
  if (provider === "openrouter") return openRouterQuotaPressure();
  return 0;
}
