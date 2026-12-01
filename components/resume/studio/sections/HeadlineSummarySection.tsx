"use client";

import { columnWidth, bodySize } from "@/lib/resume/layout/active";
import type { ResumeView } from "@/lib/schemas/resume";
import type { LineBudgets } from "@/lib/resume/layout/budgets";
import { countWrappedLines } from "@/lib/resume/layout/measure";
import { plainFromRich } from "@/lib/shared/rich-text";
import { RichTextField } from "@/components/resume/RichTextField";
import { lineLabel } from "./editor-utils";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
  budgets?: LineBudgets;
};

export function HeadlineSummarySection({ resume, onChange, budgets }: Props) {
  const summaryMax = budgets?.summaryMaxLines ?? 9;

  return (
    <div className="grid gap-4">
      <RichTextField
        label={
          <span className="flex w-full justify-between gap-2">
            Headline {lineLabel(1, 1)}
          </span>
        }
        value={resume.headline}
        onChange={(headline) => onChange({ ...resume, headline })}
        rows={2}
      />
      <RichTextField
        label={
          <span className="flex w-full justify-between gap-2">
            Summary{" "}
            {lineLabel(
              countWrappedLines(plainFromRich(resume.summary), columnWidth(), bodySize()),
              summaryMax,
            )}
          </span>
        }
        value={resume.summary}
        onChange={(summary) => onChange({ ...resume, summary })}
        rows={5}
      />
    </div>
  );
}