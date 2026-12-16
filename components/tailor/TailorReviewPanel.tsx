"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import { partitionTailorWarnings } from "@/lib/shared/tailor-display";
import { mergeReviewChanges } from "@/lib/shared/tailor-review-items";
import {
  applyKeepOriginal,
  applyUseTailored,
  changeLabel,
} from "@/lib/client/tailor/apply-tailor-choice";

type Props = {
  resume: ResumeView;
  changes: TailorResponse["changes"];
  reviewItems?: TailorResponse["reviewItems"];
  warnings: string[];
  pageOverflowLines?: number;
  onResumeChange: (next: ResumeView) => void;
};

export function TailorReviewPanel({
  resume,
  changes,
  reviewItems,
  warnings,
  pageOverflowLines = 0,
  onResumeChange,
}: Props) {
  const { review, info } = useMemo(() => partitionTailorWarnings(warnings), [warnings]);
  const exceptionChanges = useMemo(
    () => mergeReviewChanges(reviewItems, warnings, changes, resume),
    [reviewItems, warnings, changes, resume],
  );

  const showLayout = pageOverflowLines > 0;
  if (!showLayout && exceptionChanges.length === 0 && review.length === 0 && info.length === 0) {
    return null;
  }

  return (
    <div className="glass-panel space-y-4 rounded-2xl p-5">
      <div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Needs review</h3>
        <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
          Successful AI edits are already on your resume. This section only lists fallbacks, layout
          issues, and optional JD notes.
        </p>
      </div>

      {info.length ? (
        <ul className="text-xs text-zinc-500 dark:text-zinc-400">
          {info.map((line, i) => (
            <li key={`info-${i}`}>{line}</li>
          ))}
        </ul>
      ) : null}

      {showLayout ? (
        <div className="rounded-lg border border-rose-200/80 bg-rose-50/60 px-3 py-2 dark:border-rose-900 dark:bg-rose-950/30">
          <p className="text-xs text-rose-800 dark:text-rose-200">
            This layout overflows by about{" "}
            <strong className="font-medium">{pageOverflowLines}</strong> line
            {pageOverflowLines === 1 ? "" : "s"}. Shorten copy in Resume Studio or switch template.
          </p>
        </div>
      ) : null}

      {review.length ? (
        <div className="rounded-lg border border-amber-200/80 bg-amber-50/60 px-3 py-2 dark:border-amber-800 dark:bg-amber-950/30">
          <ul className="list-inside list-disc text-xs text-amber-800 dark:text-amber-200">
            {review.map((w, i) => (
              <li key={`review-${i}`}>{w}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {exceptionChanges.length ? (
        <ul className="space-y-3">
          {exceptionChanges.map((c) => {
            const hasAiWording = c.tailored.trim().length > 0;
            return (
              <li
                key={c.factId}
                className="rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-700/80"
              >
                <p className="mb-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  {changeLabel(c.factId, resume)}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Master
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {c.original}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                      AI suggested
                    </p>
                    {hasAiWording ? (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                        {c.tailored}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        AI did not return wording for this project (timeout or provider error). Use
                        the warning above, re-tailor with fallback enabled, or edit in Studio.
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn-ghost !text-xs"
                    onClick={() => onResumeChange(applyKeepOriginal(resume, c))}
                  >
                    Keep master
                  </button>
                  {hasAiWording ? (
                    <button
                      type="button"
                      className="btn-primary !text-xs"
                      onClick={() => onResumeChange(applyUseTailored(resume, c))}
                    >
                      Try AI wording
                    </button>
                  ) : (
                    <Link href="/resume/studio" className="btn-primary !text-xs">
                      Edit in Studio
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
