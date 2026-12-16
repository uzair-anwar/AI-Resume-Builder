import { z } from "zod";
import { ExperienceStepItemSchema, ProjectStepItemSchema } from "@/lib/schemas/tailoring-steps";

export const UnifiedTailorResponseSchema = z.object({
  summary: z.string().min(1),
  selectedSkillIds: z.array(z.string()),
  skillCategoryOrder: z.array(z.string()),
  experience: z.array(ExperienceStepItemSchema),
  projects: z.array(ProjectStepItemSchema),
  headline: z.string().min(1),
});

export type UnifiedTailorResponse = z.infer<typeof UnifiedTailorResponseSchema>;
