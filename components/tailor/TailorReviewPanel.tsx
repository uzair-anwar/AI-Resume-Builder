"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { ResumeView } from "@/lib/schemas/resume";
import type { TailorResponse } from "@/lib/schemas/tailoring";
import { partitionTailorWarnings } from "@/lib/shared/tailor-display";
import {
  applyKeepOriginal,
  applyUseTailored,
  changeLabel,
  changeOnResume,
} from "@/lib/client/tailor/apply-tailor-choice";
import { filterResolvedReviewWarnings, mergeReviewChanges } from "@/lib/shared/tailor-review-items";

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
  const exceptionChanges = useMemo(
    () => mergeReviewChanges(reviewItems, warnings, changes, resume),
    [reviewItems, warnings, changes, resume],
  );
  const { review, info } = useMemo(() => {
    const parted = partitionTailorWarnings(warnings);
    return {
      ...parted,
      review: filterResolvedReviewWarnings(parted.review, resume, exceptionChanges),
    };
  }, [warnings, resume, exceptionChanges]);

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
            const onResume = changeOnResume(resume, c);
            return (
              <li
                key={c.factId}
                className="rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-700/80"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {changeLabel(c.factId, resume)}
                  </p>
                  {onResume === "tailored" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
                      <span aria-hidden>✓</span> AI wording on resume
                    </span>
                  ) : onResume === "master" ? (
                    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      Using master
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                      Custom edit
                    </span>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div
                    className={
                      onResume === "master"
                        ? "rounded-lg border border-zinc-300/90 bg-zinc-50/80 p-2 dark:border-zinc-600 dark:bg-zinc-800/40"
                        : "rounded-lg border border-transparent p-2"
                    }
                  >
                    <p className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Master
                      {onResume === "master" ? (
                        <span className="ml-1 normal-case text-zinc-400">· on resume</span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                      {c.original}
                    </p>
                  </div>
                  <div
                    className={
                      onResume === "tailored"
                        ? "rounded-lg border border-emerald-300/90 bg-emerald-50/50 p-2 dark:border-emerald-800 dark:bg-emerald-950/30"
                        : "rounded-lg border border-transparent p-2"
                    }
                  >
                    <p className="text-[10px] font-medium uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                      AI suggested
                      {onResume === "tailored" ? (
                        <span className="ml-1 normal-case text-emerald-600 dark:text-emerald-400">
                          · on resume
                        </span>
                      ) : null}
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
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className={
                      onResume === "master"
                        ? "btn-ghost !text-xs ring-1 ring-zinc-300 dark:ring-zinc-600"
                        : "btn-ghost !text-xs"
                    }
                    disabled={onResume === "master"}
                    onClick={() => onResumeChange(applyKeepOriginal(resume, c))}
                  >
                    {onResume === "tailored" ? "Revert to master" : "Keep master"}
                  </button>
                  {hasAiWording ? (
                    onResume === "tailored" ? (
                      <span className="text-xs text-emerald-700 dark:text-emerald-300">
                        Remove AI wording by reverting to master.
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="btn-primary !text-xs"
                        onClick={() => onResumeChange(applyUseTailored(resume, c))}
                      >
                        Try AI wording
                      </button>
                    )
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
