export const THEME_STORAGE_KEY = "resume_tailor_theme";

export type ThemePreference = "dark" | "light" | "system";

const VALID: ThemePreference[] = ["dark", "light", "system"];

export function loadThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "dark";
  const v = localStorage.getItem(THEME_STORAGE_KEY);
  if (v && VALID.includes(v as ThemePreference)) return v as ThemePreference;
  return "dark";
}

export function saveThemePreference(mode: ThemePreference): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(THEME_STORAGE_KEY, mode);
}

export function resolveThemeIsDark(preference: ThemePreference, prefersDark: boolean): boolean {
  if (preference === "dark") return true;
  if (preference === "light") return false;
  return prefersDark;
}
