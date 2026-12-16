import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { UnifiedTailorResponseSchema } from "@/lib/schemas/tailoring-unified";

describe("UnifiedTailorResponseSchema", () => {
  it("parses minimal valid shape", () => {
    const parsed = UnifiedTailorResponseSchema.safeParse({
      summary: "Senior engineer with backend focus.",
      selectedSkillIds: ["skill-node"],
      skillCategoryOrder: ["cat-backend"],
      experience: [
        {
          experienceId: "exp-1",
          bullets: [{ text: "Built APIs.", sourceFactIds: ["fact-1"] }],
        },
      ],
      projects: [
        {
          projectId: "proj-1",
          description: "Shipped a platform.",
          sourceFactIds: ["fact-p1"],
        },
      ],
      headline: "Senior Software Engineer",
    });
    assert.equal(parsed.success, true);
  });

  it("rejects missing headline", () => {
    const parsed = UnifiedTailorResponseSchema.safeParse({
      summary: "x",
      selectedSkillIds: [],
      skillCategoryOrder: [],
      experience: [],
      projects: [],
    });
    assert.equal(parsed.success, false);
  });
});
