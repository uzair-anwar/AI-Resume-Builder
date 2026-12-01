"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ResumeView } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import type { LineBudgets } from "@/lib/resume/layout/budgets";
import {
  loadStoredTailorSession,
  saveStoredTailorSession,
  type StoredTailorSession,
} from "@/lib/client/session/session-result";
import { effectiveTemplateId } from "@/lib/client/resume/effective-template-id";

const UNDO_CAP = 40;
const PERSIST_MS = 400;

export type ResumeStudioState = {
  ready: boolean;
  resume: ResumeView;
  budgets?: LineBudgets;
  analysis: JobAnalysis | null;
  jobTitle: string;
  pdfBasename: string;
  masterId: string | undefined;
  masterTemplateId: string | undefined;
  studioTemplateId: string | undefined;
  effectiveTemplateId: string;
  canUndo: boolean;
  canRedo: boolean;
  setResume: (next: ResumeView, opts?: { skipHistory?: boolean }) => void;
  setStudioTemplateId: (id: string | undefined) => void;
  setPdfBasename: (name: string) => void;
  undo: () => void;
  redo: () => void;
  resetContactFromMaster: (masterPerson: ResumeView["person"]) => void;
};

export function useResumeStudio(): ResumeStudioState | { ready: false } {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [resume, setResumeState] = useState<ResumeView | null>(null);
  const [budgets, setBudgets] = useState<LineBudgets | undefined>();
  const [analysis, setAnalysis] = useState<JobAnalysis | null>(null);
  const [jobTitle, setJobTitle] = useState("");
  const [pdfBasename, setPdfBasenameState] = useState("");
  const [masterId, setMasterId] = useState<string | undefined>();
  const [masterTemplateId, setMasterTemplateId] = useState<string | undefined>();
  const [studioTemplateId, setStudioTemplateIdState] = useState<string | undefined>();
  const pastRef = useRef<ResumeView[]>([]);
  const futureRef = useRef<ResumeView[]>([]);
  const [historyVersion, setHistoryVersion] = useState(0);
  const sessionRef = useRef<StoredTailorSession | null>(null);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bumpHistory = useCallback(() => {
    setHistoryVersion((n) => n + 1);
  }, []);

  const persist = useCallback(() => {
    const base = sessionRef.current;
    if (!base || !resume) return;
    saveStoredTailorSession({
      ...base,
      resume,
      pdfBasename: pdfBasename || base.pdfBasename,
      studioTemplateId,
    });
    sessionRef.current = {
      ...base,
      resume,
      pdfBasename: pdfBasename || base.pdfBasename,
      studioTemplateId,
    };
  }, [resume, pdfBasename, studioTemplateId]);

  const schedulePersist = useCallback(() => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      persist();
      persistTimer.current = null;
    }, PERSIST_MS);
  }, [persist]);

  useEffect(() => {
    const stored = loadStoredTailorSession();
    if (!stored?.resume) {
      router.replace("/");
      return;
    }
    sessionRef.current = stored;
    setResumeState(stored.resume);
    setBudgets(stored.budgets);
    setAnalysis(stored.analysis ?? null);
    setJobTitle(stored.jobTitle ?? "");
    setPdfBasenameState(stored.pdfBasename ?? "");
    setMasterId(stored.masterId);
    setStudioTemplateIdState(stored.studioTemplateId);
    pastRef.current = [];
    futureRef.current = [];

    let alive = true;
    const mid = stored.masterId;
    if (mid) {
      fetch(`/api/profile?masterId=${encodeURIComponent(mid)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { masters?: { id: string; templateId: string }[]; masterId?: string } | null) => {
          if (!alive || !data?.masters) return;
          const entry = data.masters.find((m) => m.id === (data.masterId ?? mid));
          if (entry) setMasterTemplateId(entry.templateId);
        })
        .catch(() => undefined);
    }
    setReady(true);
    return () => {
      alive = false;
    };
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    schedulePersist();
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, [ready, resume, pdfBasename, studioTemplateId, schedulePersist]);

  const setResume = useCallback(
    (next: ResumeView, opts?: { skipHistory?: boolean }) => {
      setResumeState((prev) => {
        if (!prev) return next;
        if (!opts?.skipHistory && prev !== next) {
          pastRef.current = [...pastRef.current.slice(-(UNDO_CAP - 1)), prev];
          futureRef.current = [];
          bumpHistory();
        }
        return next;
      });
    },
    [bumpHistory],
  );

  const undo = useCallback(() => {
    setResumeState((current) => {
      if (!current || pastRef.current.length === 0) return current;
      const previous = pastRef.current[pastRef.current.length - 1]!;
      pastRef.current = pastRef.current.slice(0, -1);
      futureRef.current = [current, ...futureRef.current].slice(0, UNDO_CAP);
      bumpHistory();
      return previous;
    });
  }, [bumpHistory]);

  const redo = useCallback(() => {
    setResumeState((current) => {
      if (!current || futureRef.current.length === 0) return current;
      const next = futureRef.current[0]!;
      futureRef.current = futureRef.current.slice(1);
      pastRef.current = [...pastRef.current, current].slice(-UNDO_CAP);
      bumpHistory();
      return next;
    });
  }, [bumpHistory]);

  const setStudioTemplateId = useCallback((id: string | undefined) => {
    setStudioTemplateIdState(id);
  }, []);

  const setPdfBasename = useCallback((name: string) => {
    setPdfBasenameState(name);
  }, []);

  const resetContactFromMaster = useCallback(
    (masterPerson: ResumeView["person"]) => {
      setResumeState((prev) => {
        if (!prev) return prev;
        const next: ResumeView = {
          ...prev,
          person: { ...masterPerson },
        };
        pastRef.current = [...pastRef.current.slice(-(UNDO_CAP - 1)), prev];
        futureRef.current = [];
        bumpHistory();
        return next;
      });
    },
    [bumpHistory],
  );

  if (!ready || !resume) {
    return { ready: false };
  }

  const eff = effectiveTemplateId(studioTemplateId, masterTemplateId);
  void historyVersion;

  return {
    ready: true,
    resume,
    budgets,
    analysis,
    jobTitle,
    pdfBasename,
    masterId,
    masterTemplateId,
    studioTemplateId,
    effectiveTemplateId: eff,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    setResume,
    setStudioTemplateId,
    setPdfBasename,
    undo,
    redo,
    resetContactFromMaster,
  };
}