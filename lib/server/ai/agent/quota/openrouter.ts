import "server-only";
import { readProviderEnv } from "@/lib/ai/provider-config";
import type { OpenRouterQuotaSnapshot } from "./types";

let cache: OpenRouterQuotaSnapshot | null = null;
const CACHE_MS = 60_000;

export async function refreshOpenRouterQuota(): Promise<OpenRouterQuotaSnapshot | null> {
  const key = readProviderEnv().openrouter.apiKey;
  if (!key) return null;
  if (cache && Date.now() - cache.updatedAt < CACHE_MS) return cache;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/key", {
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok) return cache;
    const json = (await res.json()) as {
      data?: {
        limit_remaining?: number | null;
        limit?: number | null;
        limit_reset?: string | null;
        is_free_tier?: boolean;
      };
    };
    cache = {
      limitRemainingUsd: json.data?.limit_remaining ?? null,
      limitUsd: json.data?.limit ?? null,
      limitReset: json.data?.limit_reset ?? null,
      isFreeTier: json.data?.is_free_tier,
      updatedAt: Date.now(),
    };
    return cache;
  } catch {
    return cache;
  }
}

export function getOpenRouterQuotaCached(): OpenRouterQuotaSnapshot | null {
  return cache;
}

export function openRouterQuotaPressure(): number {
  if (!cache?.limitRemainingUsd || !cache.limitUsd) return 0;
  const ratio = cache.limitRemainingUsd / cache.limitUsd;
  if (ratio < 0.05) return 45;
  if (ratio < 0.2) return 20;
  return 0;
}
