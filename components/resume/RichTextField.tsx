"use client";

import { RichTextEditor } from "./RichTextEditor";

type Props = {
  label: React.ReactNode;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  className?: string;
  mono?: boolean;
};

export function RichTextField({ label, value, onChange, rows = 3, className, mono }: Props) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="mb-1 block font-medium">{label}</span>
      <RichTextEditor
        value={value}
        onChange={onChange}
        rows={rows}
        mono={mono}
        aria-label={typeof label === "string" ? label : undefined}
      />
    </label>
  );
}
