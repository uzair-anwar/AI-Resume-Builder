/**
 * Application Q&A uses one user-authored textarea. This helper is only for legacy
 * callers that passed question + instructions separately.
 */
export function buildApplicationAnswerPrompt(question: string, instructions?: string): string {
  const q = question.trim();
  const i = instructions?.trim() ?? "";
  if (!i) return q;
  return `${q}\n\n${i}`;
}
