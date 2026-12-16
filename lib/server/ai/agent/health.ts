import "server-only";
import {
  isProviderConfigured,
  listConfiguredProviders,
  readProviderEnv,
} from "@/lib/ai/provider-config";
import type { AiProviderId } from "@/lib/ai/provider-types";
import { providerCooldownRemainingSec, isProviderCoolingDown } from "@/lib/ai/cooldown";
import type { AiErrorCode } from "@/lib/ai/provider-types";

const lastError = new Map<AiProviderId, { code: AiErrorCode; at: number }>();
const lastSuccess = new Map<AiProviderId, number>();

export function markProviderOutcome(id: AiProviderId, ok: boolean, errorCode?: AiErrorCode): void {
  if (ok) {
    lastSuccess.set(id, Date.now());
    return;
  }
  if (errorCode) lastError.set(id, { code: errorCode, at: Date.now() });
}

export type ProviderHealthRow = {
  id: AiProviderId;
  label: string;
  status: "ready" | "cooldown" | "unconfigured";
  cooldownSecRemaining: number;
  lastErrorCode?: AiErrorCode;
};

export function listProviderHealth(): ProviderHealthRow[] {
  const cfg = readProviderEnv();
  const catalog = listConfiguredProviders(cfg);
  const rows: ProviderHealthRow[] = [];
  for (const id of ["groq", "openrouter", "gemini", "cloudflare"] as AiProviderId[]) {
    if (!isProviderConfigured(id, cfg)) {
      rows.push({
        id,
        label: catalog.find((c) => c.id === id)?.label ?? id,
        status: "unconfigured",
        cooldownSecRemaining: 0,
      });
      continue;
    }
    const cooling = isProviderCoolingDown(id);
    rows.push({
      id,
      label: catalog.find((c) => c.id === id)?.label ?? id,
      status: cooling ? "cooldown" : "ready",
      cooldownSecRemaining: providerCooldownRemainingSec(id),
      lastErrorCode: lastError.get(id)?.code,
    });
  }
  return rows;
}

export function healthPenalty(id: AiProviderId): number {
  if (isProviderCoolingDown(id)) return 10_000;
  const err = lastError.get(id);
  if (!err) return 0;
  if (err.code === "AUTH" || err.code === "INVALID_REQUEST") return 500;
  if (err.code === "RATE_LIMIT") return 80;
  return 10;
}
