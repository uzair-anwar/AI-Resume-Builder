import "server-only";
import type { MasterResume } from "@/lib/schemas/resume";
import type { JobAnalysis } from "@/lib/schemas/tailoring";
import { maxCharsForLines, summaryLineCap } from "@/lib/resume/layout/budgets";
import { activeProfile } from "@/lib/resume/layout/profile";
import { redactContactDetails } from "@/lib/server/ai/redact";
import { formatFactWithEvidence, planRewriteModes } from "@/lib/server/ats/evidence-mapper";
import { phraseInstructions, planPhrasePlacements } from "@/lib/server/ats/phrase-coverage";
import type { RoleFamily } from "@/lib/server/ats/role-families";
import {
  experienceSystemPrompt,
  formatSkillCandidateList,
  headlineSystemPrompt,
  jobTargetingBlock,
  projectSystemPrompt,
  skillsSystemPrompt,
  summarySystemPrompt,
} from "./prompt-context";
import { buildSkillCandidateSet, skillEvidenceTiers } from "./tailor-steps/build-skills";

function globalPhraseBlock(resume: MasterResume, analysis: JobAnalysis): string {
  const allFactIds = [
    ...resume.summaryFacts.map((f) => f.id),
    ...resume.experience.flatMap((e) => e.facts.map((f) => f.id)),
    ...resume.projects.flatMap((p) => p.facts.map((f) => f.id)),
  ];
  const plan = planPhrasePlacements(resume, analysis);
  return [
    "GLOBAL JD PHRASE PLAN (apply once across headline, summary, bullets, and projects):",
    "- Each planned exact phrase should appear at most ONCE in the entire resume text.",
    "- Prioritize matched JD terms in the summary and the first bullet of each role.",
    "- Never name the hiring company or its example customers (e.g. logos in the JD) in resume body text.",
    phraseInstructions(allFactIds, plan),
  ].join("\n");
}

export function unifiedTailorSystemPrompt(): string {
  return [
    "You are an expert ATS resume tailoring engine producing ONE JSON object for a single job application.",
    "Sections: summary (3 sentences), experience bullets (Google XYZ per employer), skill ID reorder only, project paragraphs, short headline.",
    "Apply the global JD phrase plan without repeating the same exact phrase in multiple sections.",
    "",
    summarySystemPrompt(),
    "",
    experienceSystemPrompt(),
    "",
    skillsSystemPrompt(),
    "",
    projectSystemPrompt(),
    "",
    headlineSystemPrompt(),
  ].join("\n");
}

export function unifiedTailorUserPrompt(
  jobText: string,
  resume: MasterResume,
  analysis: JobAnalysis,
  family: RoleFamily,
): string {
  const candidates = buildSkillCandidateSet(resume, analysis, family);
  const tiers = skillEvidenceTiers(resume);
  const summaryLines = summaryLineCap(analysis.lineBudgets);
  const maxSummaryChars = maxCharsForLines(summaryLines);
  const hasSummaryNumbers = resume.summaryFacts.some((f) =>
    /\d/.test(f.text.replace(/\d\+?\s*years?/i, "")),
  );

  const summaryFacts = resume.summaryFacts
    .map((f) => formatFactWithEvidence(f, analysis, undefined, redactContactDetails(f.text)))
    .join("\n");

  const experienceBlocks = resume.experience
    .map((exp) => {
      const modes = planRewriteModes(exp.facts, analysis);
      const facts = exp.facts
        .map((f) => {
          const maxL = analysis.lineBudgets.bullets[f.id] ?? 2;
          return formatFactWithEvidence(
            f,
            analysis,
            maxL,
            redactContactDetails(f.text),
            true,
            modes.get(f.id),
          );
        })
        .join("\n");
      const minBullets = Math.max(1, exp.facts.length - 1);
      return [
        `--- Experience ${exp.id} (${exp.company}) ---`,
        `Employer/title/dates are fixed: ${exp.company} | ${exp.title} | ${exp.startDate} – ${exp.endDate ?? "Present"}`,
        `Return experienceId "${exp.id}" with ${minBullets}-${exp.facts.length} bullets (2-3 lines each, distinct opening verbs).`,
        `Verified facts:\n${facts}`,
      ].join("\n");
    })
    .join("\n\n");

  const projectBlocks = resume.projects
    .map((proj) => {
      const facts = proj.facts
        .map((f) => formatFactWithEvidence(f, analysis, undefined, redactContactDetails(f.text)))
        .join("\n");
      const maxLines = analysis.lineBudgets.projects[proj.id] ?? 5;
      const bulletsOnPdf = activeProfile().projectStyle === "bullets";
      const formatNote = bulletsOnPdf
        ? `One paragraph synthesis for ATS (~${maxLines} wrapped lines); tagline on PDF stays fixed.`
        : `Single paragraph, max ~${maxLines} lines (~${maxLines * 110} chars).`;
      return [
        `--- Project ${proj.id} (${proj.name}) ---`,
        formatNote,
        `Verified facts:\n${facts}`,
      ].join("\n");
    })
    .join("\n\n");

  const categories = resume.skillCategories.map((c) => `${c.id}: ${c.label}`).join("\n");

  return [
    "Tailor the entire resume for the job below. Output one JSON object with keys:",
    "summary, selectedSkillIds, skillCategoryOrder, experience (one entry per experienceId below), projects (one per projectId below), headline.",
    "",
    globalPhraseBlock(resume, analysis),
    "",
    "=== SUMMARY ===",
    `Max ${summaryLines} lines (~${maxSummaryChars} chars). 3 sentences. PRIMARY stack: ${tiers.strong.join(", ") || "see facts"}.`,
    hasSummaryNumbers
      ? "Use numbers only from facts."
      : "No invented metrics in summary unless in facts.",
    `Summary facts:\n${summaryFacts}`,
    "",
    "=== EXPERIENCE (Google XYZ bullets) ===",
    experienceBlocks,
    "",
    "=== SKILLS (reorder only) ===",
    `Every candidate skill ID exactly once. Categories:\n${categories}`,
    `Candidates:\n${formatSkillCandidateList(resume, candidates, analysis)}`,
    "",
    "=== PROJECTS ===",
    projectBlocks,
    "",
    "=== HEADLINE ===",
    `After writing summary/skills: short role title (3-6 words), max ~115 chars, seniority from default "${resume.person.defaultHeadline}".`,
    `Target title: ${analysis.detectedTitle ?? analysis.focusLabel}`,
    "",
    jobTargetingBlock(jobText, analysis, family, resume),
  ].join("\n");
}
