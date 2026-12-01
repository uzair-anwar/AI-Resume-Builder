"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { ResumeView } from "@/lib/schemas/resume";
import { ResumeDocument } from "@/components/resume/ResumeDocument";
import { layoutResume } from "@/lib/resume/engine/layout";
import { getTemplate } from "@/lib/resume/templates/registry";

const PDFViewer = dynamic(
  () => import("@react-pdf/renderer").then((m) => m.PDFViewer),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[320px] items-center justify-center text-sm text-zinc-500">
        Loading preview…
      </div>
    ),
  },
);

type Props = {
  resume: ResumeView;
  templateId: string;
  zoomPercent: number;
  fontsReady: boolean;
};

export function StudioPreviewCanvas({ resume, templateId, zoomPercent, fontsReady }: Props) {
  const [previewResume, setPreviewResume] = useState(resume);
  const spec = getTemplate(templateId);
  const page = spec.page;
  const overflowPt = useMemo(
    () => layoutResume(resume, spec).overflow,
    [resume, spec],
  );

  useEffect(() => {
    const t = setTimeout(() => setPreviewResume(resume), 280);
    return () => clearTimeout(t);
  }, [resume]);

  const scale = zoomPercent / 100;
  const baseW = 420;
  const aspect = page.width / page.height;
  const viewerW = baseW;
  const viewerH = baseW / aspect;

  return (
    <div
      className="studio-dot-grid relative flex h-full min-h-0 flex-1 flex-col overflow-auto bg-zinc-100 p-6 dark:bg-zinc-900"
      style={{
        backgroundImage:
          "radial-gradient(circle, rgb(161 161 170 / 0.35) 1px, transparent 1px)",
        backgroundSize: "16px 16px",
      }}
    >
      {overflowPt > 0 ? (
        <p className="mb-3 text-center text-xs text-rose-700 dark:text-rose-300" role="status">
          Content exceeds one page on this template — shorten copy or switch template.
        </p>
      ) : null}
      <div className="mx-auto flex flex-1 items-start justify-center">
        <div
          className="origin-top rounded-sm bg-white shadow-lg ring-1 ring-zinc-200/80 transition-transform motion-reduce:transition-none dark:ring-zinc-700/80"
          style={{
            transform: `scale(${scale})`,
            width: viewerW,
            minHeight: viewerH,
          }}
        >
          {fontsReady ? (
            <PDFViewer
              width={viewerW}
              height={viewerH}
              showToolbar={false}
              className="min-h-0 border-0"
            >
              <ResumeDocument resume={previewResume} templateId={templateId} />
            </PDFViewer>
          ) : (
            <div
              className="flex items-center justify-center text-sm text-zinc-500"
              style={{ width: viewerW, height: viewerH }}
            >
              Loading fonts…
            </div>
          )}
        </div>
      </div>
    </div>
  );
}