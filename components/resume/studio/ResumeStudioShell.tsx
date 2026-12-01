"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useResumeStudio } from "@/lib/client/resume/use-resume-studio";
import { useLayoutFonts } from "@/lib/client/hooks/use-layout-fonts";
import { layoutResume } from "@/lib/resume/engine/layout";
import { getTemplate } from "@/lib/resume/templates/registry";
import { StudioTopBar } from "./StudioTopBar";
import { StudioSidebar } from "./StudioSidebar";
import { StudioPreviewCanvas } from "./StudioPreviewCanvas";
import { PageLoader } from "@/components/ui/PageLoader";

export function ResumeStudioShell() {
  const studio = useResumeStudio();
  const [zoomPercent, setZoomPercent] = useState(85);
  const [exporting, setExporting] = useState(false);

  const readyStudio = studio.ready ? studio : null;
  const templateId = readyStudio?.effectiveTemplateId;
  const fontsReady = useLayoutFonts(templateId);

  const overflowPt = useMemo(() => {
    if (!readyStudio) return 0;
    return layoutResume(readyStudio.resume, getTemplate(readyStudio.effectiveTemplateId)).overflow;
  }, [readyStudio]);

  const handleResetContact = useCallback(async () => {
    if (!readyStudio || !readyStudio.masterId) return;
    try {
      const res = await fetch(`/api/profile?masterId=${encodeURIComponent(readyStudio.masterId)}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        defaultResume: { person: import("@/lib/schemas/resume").ResumeView["person"] };
      };
      readyStudio.resetContactFromMaster(data.defaultResume.person);
    } catch {
      /* ignore */
    }
  }, [readyStudio]);

  const handleTemplateSelect = useCallback(
    (id: string) => {
      if (!readyStudio) return;
      const masterDefault = readyStudio.masterTemplateId;
      readyStudio.setStudioTemplateId(masterDefault === id ? undefined : id);
    },
    [readyStudio],
  );

  useEffect(() => {
    if (!readyStudio) return;
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        readyStudio.undo();
      } else if (e.key === "z" && e.shiftKey) {
        e.preventDefault();
        readyStudio.redo();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [readyStudio]);

  if (!readyStudio) {
    return <PageLoader label="Loading resume studio…" />;
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-zinc-50 dark:bg-zinc-950">
      <StudioTopBar
        resume={readyStudio.resume}
        templateId={readyStudio.effectiveTemplateId}
        pdfBasename={readyStudio.pdfBasename}
        onPdfBasenameChange={readyStudio.setPdfBasename}
        overflowPt={overflowPt}
        canUndo={readyStudio.canUndo}
        canRedo={readyStudio.canRedo}
        zoomPercent={zoomPercent}
        onZoomChange={setZoomPercent}
        onUndo={readyStudio.undo}
        onRedo={readyStudio.redo}
        jobTitle={readyStudio.jobTitle}
        analysis={readyStudio.analysis}
        exporting={exporting}
        onExportStart={() => setExporting(true)}
        onExportEnd={() => setExporting(false)}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="h-[42vh] min-h-0 shrink-0 lg:h-auto lg:w-[45%]">
          <StudioSidebar
            resume={readyStudio.resume}
            budgets={readyStudio.budgets}
            effectiveTemplateId={readyStudio.effectiveTemplateId}
            masterTemplateId={readyStudio.masterTemplateId}
            onResumeChange={readyStudio.setResume}
            onTemplateSelect={handleTemplateSelect}
            onResetContactFromMaster={() => void handleResetContact()}
          />
        </div>
        <div className="min-h-0 flex-1 lg:w-[55%]">
          <StudioPreviewCanvas
            resume={readyStudio.resume}
            templateId={readyStudio.effectiveTemplateId}
            zoomPercent={zoomPercent}
            fontsReady={fontsReady}
          />
        </div>
      </div>
    </div>
  );
}
