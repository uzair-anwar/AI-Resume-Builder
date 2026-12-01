import type { AiProviderId } from "./provider-types";

export type AiModelOption = { id: string; label: string };

export type ProviderModelCatalog = {
  defaultModelId: string;
  models: AiModelOption[];
};

/** Hardcoded allowlists — model choice is in the UI, not environment variables. */
export const PROVIDER_MODEL_CATALOG: Record<AiProviderId, ProviderModelCatalog> = {
  groq: {
    defaultModelId: "openai/gpt-oss-20b",
    models: [
      { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B (default)" },
      { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B" },
      { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B" },
      { id: "meta-models/muse-spark-open", label: "Muse Spark Open" },
    ],
  },
  openrouter: {
    defaultModelId: "google/gemma-4-31b-it:free",
    models: [
      { id: "google/gemma-4-31b-it:free", label: "Gemma 4 31B (free, default)" },
      { id: "google/gemma-4-26b-a4b-it:free", label: "Gemma 4 26B (free)" },
      { id: "nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (free)" },
    ],
  },
  gemini: {
    defaultModelId: "gemini-3.8-flash",
    models: [
      { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (default)" },
      { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash" },
      { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite" },
    ],
  },
  cloudflare: {
    defaultModelId: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
    models: [
      { id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", label: "Llama 3.3 70B FP8 fast (default)" },
      { id: "@cf/openai/gpt-oss-20b", label: "GPT-OSS 20B" },
      { id: "@cf/google/gemma-4-26b-a4b-it", label: "Gemma 4 26B" },
    ],
  },
};

const ALLOWED: Record<AiProviderId, Set<string>> = {
  groq: new Set(PROVIDER_MODEL_CATALOG.groq.models.map((m) => m.id)),
  openrouter: new Set(PROVIDER_MODEL_CATALOG.openrouter.models.map((m) => m.id)),
  gemini: new Set(PROVIDER_MODEL_CATALOG.gemini.models.map((m) => m.id)),
  cloudflare: new Set(PROVIDER_MODEL_CATALOG.cloudflare.models.map((m) => m.id)),
};

export function defaultModelForProvider(id: AiProviderId): string {
  return PROVIDER_MODEL_CATALOG[id].defaultModelId;
}

export function sanitizeProviderModel(id: AiProviderId, requested?: string): string {
  const catalog = PROVIDER_MODEL_CATALOG[id];
  if (requested && ALLOWED[id].has(requested)) return requested;
  return catalog.defaultModelId;
}

export function assertOpenRouterFreeModel(model: string): void {
  if (!model.endsWith(":free")) {
    throw new Error("OpenRouter models must use the :free catalog variant");
  }
}

export function sanitizeOpenRouterModel(requested?: string): string {
  const model = sanitizeProviderModel("openrouter", requested);
  assertOpenRouterFreeModel(model);
  return model;
}
