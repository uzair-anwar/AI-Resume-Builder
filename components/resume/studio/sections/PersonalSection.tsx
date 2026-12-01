"use client";

import type { ResumeView } from "@/lib/schemas/resume";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
  onResetFromMaster: () => void;
};

export function PersonalSection({ resume, onChange, onResetFromMaster }: Props) {
  const p = resume.person;
  const setPerson = (patch: Partial<ResumeView["person"]>) =>
    onChange({ ...resume, person: { ...p, ...patch } });

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500">Contact block at the top of the PDF.</p>
        <button type="button" className="btn-ghost !text-xs" onClick={onResetFromMaster}>
          Reset from master
        </button>
      </div>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        Full name
        <input
          className="input-field mt-0.5"
          value={p.name}
          onChange={(e) => setPerson({ name: e.target.value })}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        Location
        <input
          className="input-field mt-0.5"
          value={p.location}
          onChange={(e) => setPerson({ location: e.target.value })}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        Email
        <input
          className="input-field mt-0.5 font-mono text-xs"
          type="email"
          value={p.email}
          onChange={(e) => setPerson({ email: e.target.value })}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        Phone
        <input
          className="input-field mt-0.5"
          value={p.phone ?? ""}
          onChange={(e) => setPerson({ phone: e.target.value })}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        LinkedIn URL
        <input
          className="input-field mt-0.5 font-mono text-xs"
          value={p.linkedin}
          onChange={(e) => setPerson({ linkedin: e.target.value })}
        />
      </label>
      <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
        GitHub URL
        <input
          className="input-field mt-0.5 font-mono text-xs"
          value={p.github}
          onChange={(e) => setPerson({ github: e.target.value })}
        />
      </label>
    </div>
  );
}
