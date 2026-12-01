"use client";

import type { ResumeView } from "@/lib/schemas/resume";
import type { LineBudgets } from "@/lib/resume/layout/budgets";
import { HeadlineSummarySection } from "@/components/resume/studio/sections/HeadlineSummarySection";
import { ExperienceSection } from "@/components/resume/studio/sections/ExperienceSection";
import { ProjectsSection } from "@/components/resume/studio/sections/ProjectsSection";
import { EducationSection } from "@/components/resume/studio/sections/EducationSection";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
  budgets?: LineBudgets;
};

/** Legacy flat editor — prefer Resume Studio at `/resume/studio`. */
export function ResumeEditor({ resume, onChange, budgets }: Props) {
  return (
    <div className="w-full space-y-6 text-sm">
      <HeadlineSummarySection resume={resume} onChange={onChange} budgets={budgets} />
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Professional experience
        </h3>
        <ExperienceSection resume={resume} onChange={onChange} budgets={budgets} />
      </div>
      <ProjectsSection resume={resume} onChange={onChange} />
      <div>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Education
        </h3>
        <EducationSection resume={resume} onChange={onChange} />
      </div>
    </div>
  );
}
