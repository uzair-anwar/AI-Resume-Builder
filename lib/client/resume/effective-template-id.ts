import { DEFAULT_TEMPLATE_ID } from "@/lib/resume/templates/registry";

/** Template used for preview/export: studio override, then master default. */
export function effectiveTemplateId(
  studioTemplateId: string | undefined,
  masterTemplateId: string | undefined,
): string {
  return studioTemplateId ?? masterTemplateId ?? DEFAULT_TEMPLATE_ID;
}
