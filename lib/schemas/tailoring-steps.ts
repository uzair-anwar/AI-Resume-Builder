import { z } from "zod";

export const ExperienceBulletSchema = z.object({
  text: z.string().min(1).max(1500),
  sourceFactIds: z.array(z.string()).min(1),
});

export const ExperienceStepItemSchema = z.object({
  experienceId: z.string(),
  bullets: z.array(ExperienceBulletSchema),
});

export const ProjectStepItemSchema = z.object({
  projectId: z.string(),
  description: z.string().min(1).max(3000),
  sourceFactIds: z.array(z.string()).min(1),
});

export const TailorStepPreviousSchema = z.object({
  summary: z.string().optional(),
  experience: z.array(ExperienceStepItemSchema).optional(),
  selectedSkillIds: z.array(z.string()).optional(),
  skillCategoryOrder: z.array(z.string()).optional(),
  projects: z.array(ProjectStepItemSchema).optional(),
  headline: z.string().optional(),
  /** AI project copy that failed guardrails but is shown in review for optional apply. */
  projectAiSuggestions: z.record(z.string(), z.string()).optional(),
});

export type TailorStepPrevious = z.infer<typeof TailorStepPreviousSchema>;
