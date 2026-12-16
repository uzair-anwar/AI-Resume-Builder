"use client";

import { useCallback, useEffect, useState } from "react";
import type { AiStatusResponse } from "@/lib/schemas/ai-status";
import type { AgentTrace } from "@/lib/schemas/ai-status";

type Props = {
  agentMode: boolean;
  onAgentModeChange: (on: boolean) => void;
  agentTrace?: AgentTrace;
};

function statusDot(status: string): string {
  if (status === "ready") return "bg-emerald-500";
  if (status === "cooldown") return "bg-amber-500";
  return "bg-zinc-500";
}

export function AiAgentPanel({ agentMode, onAgentModeChange, agentTrace }: Props) {
  const [status, setStatus] = useState<AiStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai-status");
      if (res.ok) setStatus((await res.json()) as AiStatusResponse);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    const id = window.setInterval(() => void refresh(), 60_000);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(id);
    };
  }, [refresh]);

  const groqEntries = status?.quotas.groq ? Object.entries(status.quotas.groq) : [];
  const or = status?.quotas.openrouter;

  return (
    <div className="mt-4 rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-4 text-sm dark:border-zinc-700/80 dark:bg-zinc-900/40">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-zinc-800 dark:text-zinc-100">Smart routing</p>
          <p className="text-xs text-zinc-500">
            Picks models by task, provider health, quotas, and what worked before.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={agentMode}
            onChange={(e) => onAgentModeChange(e.target.checked)}
          />
          <span className="text-zinc-700 dark:text-zinc-300">Smart routing on</span>
        </label>
      </div>

      {loading && !status ? <p className="mt-3 text-xs text-zinc-500">Loading AI status…</p> : null}

      {status ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {status.health.map((h) => (
              <span
                key={h.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 px-2 py-0.5 text-xs dark:border-zinc-600"
                title={h.lastErrorCode ? `Last error: ${h.lastErrorCode}` : undefined}
              >
                <span className={`h-2 w-2 rounded-full ${statusDot(h.status)}`} />
                {h.label}
                {h.status === "cooldown" && h.cooldownSecRemaining > 0
                  ? ` (${h.cooldownSecRemaining}s)`
                  : null}
              </span>
            ))}
          </div>

          {status.recommendations.tailorUnified ? (
            <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
              Suggested for tailor:{" "}
              <span className="font-medium">{status.recommendations.tailorUnified}</span>
            </p>
          ) : null}

          {groqEntries.length > 0 ? (
            <p className="mt-1 text-xs text-zinc-500">
              Groq limits:{" "}
              {groqEntries
                .slice(0, 2)
                .map(([model, q]) => {
                  const parts: string[] = [];
                  if (q.requestsRemaining !== undefined) parts.push(`${q.requestsRemaining} RPD`);
                  if (q.tokensRemaining !== undefined) parts.push(`${q.tokensRemaining} TPM`);
                  return `${model.split("/").pop()}: ${parts.join(", ")}`;
                })
                .join(" · ")}
            </p>
          ) : null}

          {or?.limitRemainingUsd != null && or.limitUsd != null ? (
            <p className="mt-1 text-xs text-zinc-500">
              OpenRouter key: ${or.limitRemainingUsd.toFixed(2)} of ${or.limitUsd.toFixed(2)}{" "}
              remaining
              {or.limitReset ? ` (${or.limitReset})` : ""}
            </p>
          ) : null}
        </>
      ) : null}

      {agentTrace && agentTrace.steps.length > 0 ? (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-zinc-600 dark:text-zinc-400">
            Agent trace ({agentTrace.steps.length} steps)
          </summary>
          <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto font-mono text-[10px] text-zinc-500">
            {agentTrace.recommendation ? (
              <li className="text-zinc-600 dark:text-zinc-400">{agentTrace.recommendation}</li>
            ) : null}
            {agentTrace.steps.map((s, i) => (
              <li key={`${s.at}-${i}`}>
                {s.callKind} · {s.provider}/{s.model.split("/").pop()} · {s.ms}ms ·{" "}
                {s.ok ? "ok" : "fail"}
                {s.reason ? ` · ${s.reason}` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
