"use client";

import { activeProfile } from "@/lib/resume/layout/profile";
import type { ResumeView } from "@/lib/schemas/resume";
import { RESUME_MAX_PROJECTS } from "@/lib/resume/layout/constants";
import { RichTextField } from "@/components/resume/RichTextField";

type Props = {
  resume: ResumeView;
  onChange: (next: ResumeView) => void;
};

export function ProjectsSection({ resume, onChange }: Props) {
  const bulletProjects = activeProfile().projectStyle === "bullets";
  const projectsOnResume = resume.projects.slice(0, RESUME_MAX_PROJECTS);

  if (projectsOnResume.length === 0) {
    return <p className="text-xs text-zinc-500">No projects on this resume.</p>;
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-500">
        Up to {RESUME_MAX_PROJECTS} projects (chosen when you tailored). Edit copy only.
      </p>
      {projectsOnResume.map((p) => (
        <div
          key={p.id}
          className="rounded-xl border border-zinc-200/80 p-3 dark:border-zinc-700/80"
        >
          <label className="mb-2 block text-xs">
            <span className="text-zinc-500">Project name</span>
            <input
              className="input-field mt-0.5"
              value={p.name}
              onChange={(e) => {
                onChange({
                  ...resume,
                  projects: resume.projects.map((x) =>
                    x.id === p.id ? { ...x, name: e.target.value } : x,
                  ),
                });
              }}
            />
          </label>
          {bulletProjects ? (
            <>
              <label className="mb-2 block text-xs">
                <span className="text-zinc-500">Tagline</span>
                <input
                  className="input-field mt-0.5"
                  value={p.tagline ?? ""}
                  onChange={(e) => {
                    const tagline = e.target.value;
                    onChange({
                      ...resume,
                      projects: resume.projects.map((x) =>
                        x.id === p.id ? { ...x, tagline: tagline || undefined } : x,
                      ),
                    });
                  }}
                />
              </label>
              {(p.bullets ?? []).map((b, bi) => (
                <div key={bi} className="mt-2">
                  <RichTextField
                    label={`Bullet ${bi + 1}`}
                    value={b.text}
                    onChange={(text) => {
                      const bullets = (p.bullets ?? []).map((bb, j) =>
                        j === bi ? { ...bb, text } : bb,
                      );
                      onChange({
                        ...resume,
                        projects: resume.projects.map((x) =>
                          x.id === p.id
                            ? { ...x, bullets, description: bullets.map((bb) => bb.text).join(" ") }
                            : x,
                        ),
                      });
                    }}
                    rows={3}
                  />
                </div>
              ))}
            </>
          ) : (
            <RichTextField
              label="Description"
              value={p.description}
              onChange={(description) => {
                onChange({
                  ...resume,
                  projects: resume.projects.map((x) => (x.id === p.id ? { ...x, description } : x)),
                });
              }}
              rows={4}
            />
          )}
        </div>
      ))}
    </div>
  );
}
