"use client";

import type { ResumeView } from "@/lib/schemas/resume";
import type { LineBudgets } from "@/lib/resume/layout/budgets";
import { countBulletLines } from "@/lib/resume/layout/measure";
import { plainFromRich } from "@/lib/shared/rich-text";
import { RichTextField } from "@/components/resume/RichTextField";
import { lineLabel } from "./editor-utils";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
  budgets?: LineBudgets;
};

export function ExperienceSection({ resume, onChange, budgets }: Props) {
  return (
    <div className="space-y-3">
      {resume.experience.map((exp, ei) => (
        <details
          key={exp.id}
          className="group rounded-xl border border-zinc-200/80 bg-white/40 p-3 dark:border-zinc-700/80 dark:bg-zinc-900/30"
          open={ei === 0}
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
            <span className="truncate">
              {exp.title} — {exp.company}
            </span>
            <span className="flex shrink-0 items-center gap-2 text-xs font-normal text-zinc-500">
              {exp.bullets.length} bullets
              <svg
                className="h-4 w-4 text-zinc-400 transition-transform duration-200 group-open:rotate-180"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden
              >
                <path
                  d="M4 6l4 4 4-4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="text-zinc-500">Role title</span>
              <input
                className="input-field mt-0.5"
                value={exp.title}
                onChange={(e) => {
                  const experience = resume.experience.map((x, i) =>
                    i === ei ? { ...x, title: e.target.value } : x,
                  );
                  onChange({ ...resume, experience });
                }}
              />
            </label>
            <label className="block text-xs">
              <span className="text-zinc-500">Company</span>
              <input
                className="input-field mt-0.5"
                value={exp.company}
                onChange={(e) => {
                  const experience = resume.experience.map((x, i) =>
                    i === ei ? { ...x, company: e.target.value } : x,
                  );
                  onChange({ ...resume, experience });
                }}
              />
            </label>
          </div>
          {exp.bullets.map((b, bi) => {
            const fid = b.sourceFactIds[0];
            const max = fid ? (budgets?.bullets[fid] ?? 2) : 2;
            return (
              <div key={bi} className="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                <RichTextField
                  label={
                    <span className="flex w-full justify-between gap-2">
                      Bullet {bi + 1} {lineLabel(countBulletLines(plainFromRich(b.text)), max)}
                    </span>
                  }
                  value={b.text}
                  onChange={(text) => {
                    const experience = resume.experience.map((x, i) =>
                      i !== ei
                        ? x
                        : {
                            ...x,
                            bullets: x.bullets.map((bb, j) => (j === bi ? { ...bb, text } : bb)),
                          },
                    );
                    onChange({ ...resume, experience });
                  }}
                  rows={3}
                />
                <button
                  type="button"
                  className="mt-1 text-xs text-rose-600 hover:underline"
                  onClick={() => {
                    const experience = resume.experience.map((x, i) =>
                      i !== ei ? x : { ...x, bullets: x.bullets.filter((_, j) => j !== bi) },
                    );
                    onChange({ ...resume, experience });
                  }}
                >
                  Remove bullet
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="mt-2 text-xs text-indigo-600 hover:underline dark:text-indigo-400"
            onClick={() => {
              const experience = resume.experience.map((x, i) =>
                i !== ei ? x : { ...x, bullets: [...x.bullets, { text: "", sourceFactIds: [] }] },
              );
              onChange({ ...resume, experience });
            }}
          >
            Add bullet
          </button>
        </details>
      ))}
    </div>
  );
}
