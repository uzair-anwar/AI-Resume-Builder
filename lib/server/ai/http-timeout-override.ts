import "server-only";

import { AI_HTTP_TIMEOUT_MS } from "@/lib/ai/provider-config";

let overrideMs: number | undefined;

export function runWithHttpTimeoutMs<T>(timeoutMs: number, fn: () => Promise<T>): Promise<T> {
  const prev = overrideMs;
  overrideMs = timeoutMs;
  return fn().finally(() => {
    overrideMs = prev;
  });
}

export function resolveHttpTimeoutMs(): number {
  return overrideMs ?? AI_HTTP_TIMEOUT_MS;
}
