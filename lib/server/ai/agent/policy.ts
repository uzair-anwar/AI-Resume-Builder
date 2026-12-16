import "server-only";
import type { AiProviderId } from "@/lib/ai/provider-types";
import { defaultModelForProvider } from "@/lib/ai/provider-models";
import type { AiCallKind } from "./types";

export type ModelTier = { provider: AiProviderId; model: string; priority: number };

/** Curated ladders (Option A). Higher priority = try earlier when agent routes. */
const UNIFIED_GROQ_LADDER: ModelTier[] = [
  { provider: "groq", model: "openai/gpt-oss-120b", priority: 100 },
  { provider: "groq", model: "qwen/qwen3.8-27b", priority: 90 },
  { provider: "groq", model: "openai/gpt-oss-20b", priority: 50 },
];

const SECTION_GROQ_LADDER: ModelTier[] = [
  { provider: "groq", model: "openai/gpt-oss-20b", priority: 80 },
  { provider: "groq", model: "openai/gpt-oss-120b", priority: 70 },
];

const PROSE_GROQ_LADDER: ModelTier[] = [
  { provider: "groq", model: "openai/gpt-oss-20b", priority: 85 },
  { provider: "gemini", model: "gemini-3.8-flash", priority: 75 },
];

function ladderForKind(kind: AiCallKind): ModelTier[] {
  if (kind === "tailor.unified" || kind === "tailor.unified_fix") {
    return [...UNIFIED_GROQ_LADDER];
  }
  if (kind.startsWith("tailor.section.")) {
    return [...SECTION_GROQ_LADDER];
  }
  return [...PROSE_GROQ_LADDER];
}

export function providerPreferenceForKind(kind: AiCallKind): AiProviderId[] {
  if (kind === "tailor.unified" || kind === "tailor.unified_fix") {
    return ["groq", "openrouter", "gemini", "cloudflare"];
  }
  if (kind.startsWith("tailor.section.")) {
    return ["groq", "openrouter", "gemini", "cloudflare"];
  }
  return ["groq", "gemini", "openrouter", "cloudflare"];
}

export function policyCandidates(kind: AiCallKind, configured: Set<AiProviderId>): ModelTier[] {
  const pref = providerPreferenceForKind(kind);
  const base = ladderForKind(kind);
  const out: ModelTier[] = [];
  for (const pid of pref) {
    if (!configured.has(pid)) continue;
    const fromLadder = base.filter((t) => t.provider === pid);
    if (fromLadder.length) {
      out.push(...fromLadder);
    } else {
      out.push({
        provider: pid,
        model: defaultModelForProvider(pid),
        priority: 40,
      });
    }
  }
  return out;
}

export function escalateTier(
  kind: AiCallKind,
  current: { provider: AiProviderId; model: string },
  configured: Set<AiProviderId>,
): ModelTier | null {
  const candidates = policyCandidates(kind, configured);
  const idx = candidates.findIndex(
    (c) => c.provider === current.provider && c.model === current.model,
  );
  if (idx < 0) return candidates[0] ?? null;
  return candidates[idx + 1] ?? null;
}
