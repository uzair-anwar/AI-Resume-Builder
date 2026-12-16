const KEY = "resume-tailor-agent-mode";

export function loadAgentMode(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = localStorage.getItem(KEY);
    if (v === null) return true;
    return v === "1";
  } catch {
    return true;
  }
}

export function saveAgentMode(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}
