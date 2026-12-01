"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  loadThemePreference,
  resolveThemeIsDark,
  saveThemePreference,
  type ThemePreference,
} from "@/lib/client/theme/theme-storage";

type ThemeContextValue = {
  preference: ThemePreference;
  setPreference: (mode: ThemePreference) => void;
  cyclePreference: () => void;
  resolvedDark: boolean;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyDarkClass(dark: boolean) {
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    typeof window !== "undefined" ? loadThemePreference() : "dark",
  );
  const [resolvedDark, setResolvedDark] = useState(() => {
    if (typeof window === "undefined") return true;
    const pref = loadThemePreference();
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    return resolveThemeIsDark(pref, prefersDark);
  });

  const syncTheme = useCallback((pref: ThemePreference) => {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = resolveThemeIsDark(pref, prefersDark);
    applyDarkClass(dark);
    setResolvedDark(dark);
  }, []);

  useEffect(() => {
    if (preference !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => syncTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [preference, syncTheme]);

  const setPreference = useCallback(
    (mode: ThemePreference) => {
      saveThemePreference(mode);
      setPreferenceState(mode);
      syncTheme(mode);
    },
    [syncTheme],
  );

  const cyclePreference = useCallback(() => {
    const order: ThemePreference[] = ["dark", "light", "system"];
    const idx = order.indexOf(preference);
    const next = order[(idx + 1) % order.length]!;
    setPreference(next);
  }, [preference, setPreference]);

  const value = useMemo(
    () => ({ preference, setPreference, cyclePreference, resolvedDark }),
    [preference, setPreference, cyclePreference, resolvedDark],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
