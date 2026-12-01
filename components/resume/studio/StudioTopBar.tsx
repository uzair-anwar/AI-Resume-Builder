"use client";

import Link from "next/link";
import { useCallback } from "react";
import { pdf } from "@react-pdf/renderer";
import type { ResumeView } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import { ResumeDocument } from "@/components/resume/ResumeDocument";
import { sanitizePdfDownloadName } from "@/lib/shared/format";
import { defaultResumePdfBasename } from "@/lib/shared/job-title";
import { getTemplate } from "@/lib/resume/templates/registry";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

type Props = {
  resume: ResumeView;
  templateId: string;
  pdfBasename: string;
  onPdfBasenameChange: (v: string) => void;
  overflowPt: number;
  canUndo: boolean;
  canRedo: boolean;
  zoomPercent: number;
  onZoomChange: (v: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  jobTitle?: string;
  analysis?: JobAnalysis | null;
  exporting?: boolean;
  onExportStart?: () => void;
  onExportEnd?: () => void;
};

export function StudioTopBar({
  resume,
  templateId,
  pdfBasename,
  onPdfBasenameChange,
  overflowPt,
  canUndo,
  canRedo,
  zoomPercent,
  onZoomChange,
  onUndo,
  onRedo,
  jobTitle,
  analysis,
  exporting,
  onExportStart,
  onExportEnd,
}: Props) {
  const pageBadge =
    overflowPt <= 0 ? (
      <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 sm:inline dark:bg-emerald-900 dark:text-emerald-200">
        1 page
      </span>
    ) : (
      <span className="hidden rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-800 sm:inline dark:bg-rose-900 dark:text-rose-200">
        Overflows ~{Math.ceil(overflowPt / getTemplate(templateId).profile.lineHeight)} lines
      </span>
    );

  const exportPdf = useCallback(async () => {
    onExportStart?.();
    try {
      const blob = await pdf(<ResumeDocument resume={resume} templateId={templateId} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const fallback = defaultResumePdfBasename(resume.person.name, {
        jobTitle,
        resumeHeadline: resume.headline,
        detectedTitle: analysis?.detectedTitle,
        hiringCompanyNames: analysis?.hiringCompanyNames,
      });
      a.download = sanitizePdfDownloadName(pdfBasename.trim() || fallback);
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      onExportEnd?.();
    }
  }, [resume, templateId, pdfBasename, jobTitle, analysis, onExportStart, onExportEnd]);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-zinc-200/80 bg-white/80 px-3 backdrop-blur dark:border-zinc-700/80 dark:bg-zinc-950/80 sm:gap-3 sm:px-4">
      <Link href="/" className="btn-ghost shrink-0 !px-2 !py-1 text-sm">
        ← Tailor
      </Link>
      <label className="hidden min-w-0 flex-1 sm:block">
        <span className="sr-only">Document title</span>
        <input
          className="input-field !py-1 text-sm font-medium"
          value={pdfBasename}
          onChange={(e) => onPdfBasenameChange(e.target.value)}
          placeholder="PDF filename"
          aria-label="PDF filename"
        />
      </label>
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          className="btn-ghost !px-2 !py-1 text-sm"
          disabled={!canUndo}
          onClick={onUndo}
          title="Undo"
        >
          Undo
        </button>
        <button
          type="button"
          className="btn-ghost !px-2 !py-1 text-sm"
          disabled={!canRedo}
          onClick={onRedo}
          title="Redo"
        >
          Redo
        </button>
      </div>
      <label className="hidden items-center gap-1 text-xs text-zinc-600 sm:flex dark:text-zinc-400">
        Zoom
        <input
          type="range"
          min={50}
          max={125}
          step={5}
          value={zoomPercent}
          onChange={(e) => onZoomChange(Number(e.target.value))}
          className="w-20"
          aria-label="Preview zoom"
        />
        <span className="w-8 tabular-nums">{zoomPercent}%</span>
      </label>
      {pageBadge}
      <ThemeToggle className="!h-9 !w-9 shrink-0" />
      <button
        type="button"
        className="btn-primary !text-sm"
        disabled={exporting}
        onClick={() => void exportPdf()}
      >
        {exporting ? "Exporting…" : "Export PDF"}
      </button>
    </header>
  );
}
