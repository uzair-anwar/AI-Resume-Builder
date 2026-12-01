"use client";

import { useState } from "react";
import type { ResumeView } from "@/lib/schemas/resume";
import type { LineBudgets } from "@/lib/resume/layout/budgets";
import { PersonalSection } from "./sections/PersonalSection";
import { HeadlineSummarySection } from "./sections/HeadlineSummarySection";
import { ExperienceSection } from "./sections/ExperienceSection";
import { ProjectsSection } from "./sections/ProjectsSection";
import { EducationSection } from "./sections/EducationSection";
import { SkillsReadOnlySection } from "./sections/SkillsReadOnlySection";
import { TemplatePicker } from "./TemplatePicker";

type Props = {
  resume: ResumeView;
  budgets?: LineBudgets;
  effectiveTemplateId: string;
  masterTemplateId: string | undefined;
  onResumeChange: (next: ResumeView) => void;
  onTemplateSelect: (templateId: string) => void;
  onResetContactFromMaster: () => void;
};

type SideTab = "content" | "design";

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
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
  );
}

function AccordionSection({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details
      className="group border-b border-zinc-200/80 py-3 dark:border-zinc-700/80"
      open={defaultOpen}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-zinc-800 marker:hidden dark:text-zinc-200 [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <ChevronIcon className="shrink-0 text-zinc-400 transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export function StudioSidebar({
  resume,
  budgets,
  effectiveTemplateId,
  masterTemplateId,
  onResumeChange,
  onTemplateSelect,
  onResetContactFromMaster,
}: Props) {
  const [tab, setTab] = useState<SideTab>("content");

  return (
    <div className="flex h-full min-h-0 flex-col border-r border-zinc-200/80 bg-white/60 dark:border-zinc-700/80 dark:bg-zinc-950/40">
      <div className="flex shrink-0 border-b border-zinc-200/80 dark:border-zinc-700/80">
        <button
          type="button"
          className={`flex-1 px-4 py-2.5 text-sm font-medium ${
            tab === "content"
              ? "border-b-2 border-indigo-500 text-indigo-700 dark:text-indigo-300"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
          onClick={() => setTab("content")}
        >
          Content
        </button>
        <button
          type="button"
          className={`flex-1 px-4 py-2.5 text-sm font-medium ${
            tab === "design"
              ? "border-b-2 border-indigo-500 text-indigo-700 dark:text-indigo-300"
              : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
          }`}
          onClick={() => setTab("design")}
        >
          Design
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-2">
        {tab === "content" ? (
          <>
            <AccordionSection title="Personal info" defaultOpen>
              <PersonalSection
                resume={resume}
                onChange={onResumeChange}
                onResetFromMaster={onResetContactFromMaster}
              />
            </AccordionSection>
            <AccordionSection title="Headline & summary" defaultOpen>
              <HeadlineSummarySection resume={resume} onChange={onResumeChange} budgets={budgets} />
            </AccordionSection>
            <AccordionSection title="Experience">
              <ExperienceSection resume={resume} onChange={onResumeChange} budgets={budgets} />
            </AccordionSection>
            <AccordionSection title="Projects">
              <ProjectsSection resume={resume} onChange={onResumeChange} />
            </AccordionSection>
            <AccordionSection title="Education">
              <EducationSection resume={resume} onChange={onResumeChange} />
            </AccordionSection>
            <AccordionSection title="Skills">
              <SkillsReadOnlySection resume={resume} />
            </AccordionSection>
          </>
        ) : (
          <TemplatePicker
            selectedId={effectiveTemplateId}
            masterDefaultId={masterTemplateId}
            onSelect={onTemplateSelect}
          />
        )}
      </div>
    </div>
  );
}