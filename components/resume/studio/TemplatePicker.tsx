"use client";

import { listTemplates } from "@/lib/resume/templates/registry";

type Props = {
  selectedId: string;
  masterDefaultId: string | undefined;
  onSelect: (templateId: string) => void;
};

export function TemplatePicker({ selectedId, masterDefaultId, onSelect }: Props) {
  const templates = listTemplates();

  return (
    <div className="space-y-3">
      {masterDefaultId && selectedId !== masterDefaultId ? (
        <p className="rounded-lg border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          Layout differs from this master&apos;s default. One-page fit may change when you switch
          templates.
        </p>
      ) : null}
      <div className="grid gap-2">
        {templates.map((t) => {
          const active = t.id === selectedId;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelect(t.id)}
              className={`rounded-xl border p-3 text-left transition-colors ${
                active
                  ? "border-indigo-400 bg-indigo-50/80 dark:border-indigo-500 dark:bg-indigo-950/40"
                  : "border-zinc-200/80 hover:border-zinc-300 dark:border-zinc-700/80 dark:hover:border-zinc-600"
              }`}
            >
              <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {t.label}
              </span>
              <span className="mt-0.5 block text-xs text-zinc-600 dark:text-zinc-400">
                {t.description}
              </span>
              {masterDefaultId === t.id ? (
                <span className="mt-1 inline-block text-[10px] font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                  Master default
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
