import "server-only";
import type { GroqQuotaSnapshot } from "./types";

const byModel = new Map<string, GroqQuotaSnapshot>();

function parseIntHeader(headers: Headers, name: string): number | undefined {
  const v = headers.get(name);
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
}

export function ingestGroqHeaders(model: string, headers: Headers): void {
  const snap: GroqQuotaSnapshot = {
    requestsRemaining: parseIntHeader(headers, "x-ratelimit-remaining-requests"),
    tokensRemaining: parseIntHeader(headers, "x-ratelimit-remaining-tokens"),
    requestsLimit: parseIntHeader(headers, "x-ratelimit-limit-requests"),
    tokensLimit: parseIntHeader(headers, "x-ratelimit-limit-tokens"),
    updatedAt: Date.now(),
  };
  if (snap.requestsRemaining === undefined && snap.tokensRemaining === undefined) {
    return;
  }
  byModel.set(model, snap);
}

export function getGroqQuotaByModel(): Record<string, GroqQuotaSnapshot> {
  const out: Record<string, GroqQuotaSnapshot> = {};
  for (const [k, v] of byModel) out[k] = v;
  return out;
}

export function groqQuotaPressure(model: string): number {
  const s = byModel.get(model);
  if (!s) return 0;
  let pressure = 0;
  if (s.requestsRemaining !== undefined && s.requestsLimit) {
    const ratio = s.requestsRemaining / s.requestsLimit;
    if (ratio < 0.05) pressure += 40;
    else if (ratio < 0.15) pressure += 20;
  }
  if (s.tokensRemaining !== undefined && s.tokensLimit) {
    const ratio = s.tokensRemaining / s.tokensLimit;
    if (ratio < 0.1) pressure += 35;
    else if (ratio < 0.25) pressure += 15;
  }
  return pressure;
}
