"use client";

import type { ResumeView } from "@/lib/schemas/resume";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
};

export function EducationSection({ resume, onChange }: Props) {
  return (
    <div className="grid gap-3">
      {resume.education.map((ed, ei) => (
        <div
          key={ed.id}
          className="rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-700/80"
        >
          <label className="mb-2 block text-xs">
            <span className="text-zinc-500">Degree</span>
            <input
              className="input-field mt-0.5"
              value={ed.degree}
              onChange={(e) => {
                const education = resume.education.map((x, i) =>
                  i === ei ? { ...x, degree: e.target.value } : x,
                );
                onChange({ ...resume, education });
              }}
            />
          </label>
          <label className="block text-xs">
            <span className="text-zinc-500">Institution</span>
            <input
              className="input-field mt-0.5"
              value={ed.institution}
              onChange={(e) => {
                const education = resume.education.map((x, i) =>
                  i === ei ? { ...x, institution: e.target.value } : x,
                );
                onChange({ ...resume, education });
              }}
            />
          </label>
        </div>
      ))}
    </div>
  );
}
