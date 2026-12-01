"use client";

import type { ResumeView } from "@/lib/schemas/resume";

type Props = {
  resume: ResumeView;
};

export function SkillsReadOnlySection({ resume }: Props) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-zinc-500">
        Skill set comes from tailoring. Re-run{" "}
        <strong className="font-medium">Tailor resume</strong> on the home page to change categories
        or items.
      </p>
      <ul className="space-y-2">
        {resume.skills.map((cat) => (
          <li
            key={cat.categoryId}
            className="rounded-lg border border-zinc-200/80 px-3 py-2 dark:border-zinc-700/80"
          >
            <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
              {cat.categoryLabel}
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              {cat.items.map((i) => i.name).join(" · ")}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
