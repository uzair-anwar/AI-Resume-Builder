import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";

const bulletSchema = {
  type: "object",
  additionalProperties: false,
  required: ["text", "sourceFactIds"],
  properties: {
    text: { type: "string" },
    sourceFactIds: { type: "array", items: { type: "string" } },
  },
} as const;

function experienceItemSchema(expIds: string[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["experienceId", "bullets"],
    properties: {
      experienceId: expIds.length > 0 ? { type: "string", enum: expIds } : { type: "string" },
      bullets: { type: "array", items: bulletSchema },
    },
  } as const;
}

function projectItemSchema(projIds: string[]) {
  return {
    type: "object",
    additionalProperties: false,
    required: ["projectId", "description", "sourceFactIds"],
    properties: {
      projectId: projIds.length > 0 ? { type: "string", enum: projIds } : { type: "string" },
      description: { type: "string" },
      sourceFactIds: { type: "array", items: { type: "string" } },
    },
  } as const;
}

/** Provider strict JSON schema for one-shot resume tailoring. */
export function buildUnifiedTailorJsonSchema(tailoring: MasterResume): Record<string, unknown> {
  const expIds = tailoring.experience.map((e) => e.id);
  const projIds = tailoring.projects.map((p) => p.id);

  return {
    name: "unified_tailor",
    strict: false,
    schema: {
      type: "object",
      additionalProperties: false,
      required: [
        "summary",
        "selectedSkillIds",
        "skillCategoryOrder",
        "experience",
        "projects",
        "headline",
      ],
      properties: {
        summary: { type: "string" },
        selectedSkillIds: { type: "array", items: { type: "string" } },
        skillCategoryOrder: { type: "array", items: { type: "string" } },
        experience: {
          type: "array",
          items: experienceItemSchema(expIds),
        },
        projects: {
          type: "array",
          items: projectItemSchema(projIds),
        },
        headline: { type: "string" },
      },
    },
  };
}
