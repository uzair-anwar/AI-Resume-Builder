"use client";

import { useEffect, useRef } from "react";
import type { AiProviderCatalog, AiProviderChoice, AiProviderId } from "@/lib/ai/provider-types";
import { resolveModelPickerProvider } from "@/lib/ai/ui-helpers";
import type { AgentTrace } from "@/lib/schemas/ai-status";
import { AiAgentPanel } from "@/components/tailor/AiAgentPanel";

type Props = {
  open: boolean;
  onClose: () => void;
  provider: AiProviderChoice;
  onProviderChange: (v: AiProviderChoice) => void;
  allowFallback: boolean;
  onAllowFallbackChange: (v: boolean) => void;
  agentMode: boolean;
  onAgentModeChange: (v: boolean) => void;
  serverProviders: AiProviderCatalog[];
  fallbackOrder: AiProviderId[];
  modelsByProvider: Partial<Record<AiProviderId, string>>;
  onModelChange: (providerId: AiProviderId, modelId: string) => void;
  agentTrace?: AgentTrace;
};

export function AiSettingsModal({
  open,
  onClose,
  provider,
  onProviderChange,
  allowFallback,
  onAllowFallbackChange,
  agentMode,
  onAgentModeChange,
  serverProviders,
  fallbackOrder,
  modelsByProvider,
  onModelChange,
  agentTrace,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const modelPickerProvider = resolveModelPickerProvider(provider, serverProviders, fallbackOrder);
  const modelCatalog = serverProviders.find((p) => p.id === modelPickerProvider);
  const selectedModel =
    (modelPickerProvider && modelsByProvider[modelPickerProvider]) ||
    modelCatalog?.defaultModelId ||
    "";

  return (
    <dialog
      ref={dialogRef}
      className="fixed left-1/2 top-1/2 z-[200] max-h-[min(90vh,40rem)] w-[min(calc(100vw-2rem),32rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
      onClose={onClose}
    >
      <form method="dialog" className="p-5">
        <ModalHeader onClose={onClose} />

        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          For recruiting and business users, leave <strong>Smart routing</strong> on and close this
          dialog. The server agent picks models using health, quotas, and past results.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            AI provider
            <select
              className="input-field select-field mt-1 w-full"
              value={provider}
              disabled={agentMode}
              onChange={(e) => onProviderChange(e.target.value as AiProviderChoice)}
            >
              <option value="auto">Auto (recommended)</option>
              {serverProviders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
            {agentMode ? (
              <span className="mt-1 block text-xs text-zinc-500">
                Locked while Smart routing is on — uses Auto + agent picks.
              </span>
            ) : null}
          </label>
          <label className="block text-sm font-medium">
            Model
            {modelPickerProvider && modelCatalog ? (
              <>
                <span className="ml-1 text-xs font-normal text-zinc-500">
                  ({modelCatalog.label})
                </span>
                <select
                  className="input-field select-field mt-1 w-full"
                  value={selectedModel}
                  disabled={agentMode}
                  onChange={(e) => onModelChange(modelPickerProvider, e.target.value)}
                >
                  {modelCatalog.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <p className="mt-1 text-xs text-zinc-500">No provider configured on server</p>
            )}
          </label>
        </div>

        <label className="mt-4 flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={allowFallback}
            onChange={(e) => onAllowFallbackChange(e.target.checked)}
          />
          <span className="text-zinc-600 dark:text-zinc-400">
            Allow fallback to another provider if the chosen one is rate-limited or unavailable.
          </span>
        </label>

        <AiAgentPanel
          agentMode={agentMode}
          onAgentModeChange={onAgentModeChange}
          agentTrace={agentTrace}
        />

        <div className="mt-5 flex justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-700">
          <button type="submit" className="btn-primary">
            Done
          </button>
        </div>
      </form>
    </dialog>
  );
}

function ModalHeader({ onClose }: { onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">Advanced AI settings</h2>
        <p className="text-xs text-zinc-500">Engineering / power users only</p>
      </div>
      <button
        type="button"
        className="rounded-md px-2 py-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        aria-label="Close"
        onClick={onClose}
      >
        ×
      </button>
    </div>
  );
}
