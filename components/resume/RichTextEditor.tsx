"use client";

import { useCallback, useEffect, useRef } from "react";
import { richHtmlToMarkup, richMarkupToHtml } from "@/lib/shared/rich-text-dom";

type Props = {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  className?: string;
  mono?: boolean;
  "aria-label"?: string;
};

export function RichTextEditor({
  value,
  onChange,
  rows = 3,
  className,
  mono,
  "aria-label": ariaLabel,
}: Props) {
  const editorRef = useRef<HTMLDivElement>(null);
  const focusedRef = useRef(false);
  const minH = Math.max(48, rows * 24);

  const syncFromValue = useCallback(() => {
    const el = editorRef.current;
    if (!el || focusedRef.current) return;
    const html = richMarkupToHtml(value);
    if (el.innerHTML !== html) el.innerHTML = html || "<div><br></div>";
  }, [value]);

  useEffect(() => {
    syncFromValue();
  }, [syncFromValue]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const next = richHtmlToMarkup(el);
    if (next !== value) onChange(next);
  }, [onChange, value]);

  const runCommand = (cmd: string, val?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, val);
    emitChange();
  };

  const toggleSmall = () => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return;
    const range = sel.getRangeAt(0);
    const span = document.createElement("span");
    span.dataset.rich = "small";
    try {
      range.surroundContents(span);
    } catch {
      const frag = range.extractContents();
      span.appendChild(frag);
      range.insertNode(span);
    }
    sel.removeAllRanges();
    emitChange();
  };

  const insertList = (ordered: boolean) => {
    editorRef.current?.focus();
    document.execCommand(ordered ? "insertOrderedList" : "insertUnorderedList");
    emitChange();
  };

  const setFontSize = (size: "normal" | "small") => {
    if (size === "small") {
      toggleSmall();
      return;
    }
    const sel = window.getSelection();
    if (!sel?.rangeCount) return;
    const range = sel.getRangeAt(0);
    const container = range.commonAncestorContainer;
    const el =
      container.nodeType === Node.ELEMENT_NODE
        ? (container as HTMLElement)
        : container.parentElement;
    const small = el?.closest?.('[data-rich="small"]');
    if (small) {
      const parent = small.parentNode;
      while (small.firstChild) parent?.insertBefore(small.firstChild, small);
      parent?.removeChild(small);
      emitChange();
    }
  };

  return (
    <div className={className}>
      <div className="mb-1.5 flex flex-wrap items-center gap-0.5 rounded-lg border border-zinc-200/80 bg-zinc-50/80 p-1 dark:border-zinc-600/80 dark:bg-zinc-900/50">
        <ToolbarBtn title="Bold" onClick={() => runCommand("bold")}>
          <span className="font-bold">B</span>
        </ToolbarBtn>
        <ToolbarBtn title="Italic" onClick={() => runCommand("italic")}>
          <span className="italic">I</span>
        </ToolbarBtn>
        <ToolbarBtn title="Smaller text in PDF" onClick={() => setFontSize("small")}>
          <span className="text-[10px]">A</span>
        </ToolbarBtn>
        <ToolbarBtn title="Normal size" onClick={() => setFontSize("normal")}>
          <span className="text-xs">A</span>
        </ToolbarBtn>
        <span className="mx-0.5 h-5 w-px bg-zinc-300 dark:bg-zinc-600" aria-hidden />
        <ToolbarBtn title="Bullet list" onClick={() => insertList(false)}>
          •≡
        </ToolbarBtn>
        <ToolbarBtn title="Numbered list" onClick={() => insertList(true)}>
          1.
        </ToolbarBtn>
      </div>
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        aria-label={ariaLabel}
        contentEditable
        suppressContentEditableWarning
        className={`rich-editor input-field overflow-y-auto text-sm leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500/40 ${
          mono ? "font-mono text-xs" : ""
        }`}
        style={{ minHeight: minH }}
        onFocus={() => {
          focusedRef.current = true;
        }}
        onBlur={() => {
          focusedRef.current = false;
          emitChange();
        }}
        onInput={emitChange}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
        }}
      />
    </div>
  );
}

function ToolbarBtn({
  children,
  title,
  onClick,
}: {
  children: React.ReactNode;
  title: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      title={title}
      className="min-w-[28px] rounded px-2 py-1 text-xs text-zinc-700 hover:bg-white dark:text-zinc-200 dark:hover:bg-zinc-800"
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
