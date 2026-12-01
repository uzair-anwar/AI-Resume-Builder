import "server-only";

export function isTransientTailorAiFailure(message?: string): boolean {
  if (!message) return false;
  const m = message.toLowerCase();
  return (
    m.includes("timed out") ||
    m.includes("rate limit") ||
    m.includes("unavailable") ||
    m.includes("no ai provider")
  );
}

export function keptOriginalProjectWarning(projectName: string, message?: string): string {
  const m = (message ?? "").toLowerCase();
  if (m.includes("timed out")) {
    return `Kept original description for ${projectName} (AI timed out — re-tailor or edit in Studio).`;
  }
  if (m.includes("rate limit")) {
    return `Kept original description for ${projectName} (AI rate-limited — re-tailor in a minute or edit in Studio).`;
  }
  return `Kept original description for ${projectName}.`;
}

/** Extract project name from kept-original warning (with or without reason suffix). */
export function projectNameFromKeptOriginalWarning(warning: string): string | null {
  const prefix = "Kept original description for ";
  if (!warning.startsWith(prefix)) return null;
  const rest = warning.slice(prefix.length);
  const end = rest.search(/[.(]/);
  const name = (end === -1 ? rest : rest.slice(0, end)).trim();
  return name || null;
}
