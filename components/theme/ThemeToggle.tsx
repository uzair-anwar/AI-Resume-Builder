"use client";

import { useTheme } from "@/components/theme/ThemeProvider";
import type { ThemePreference } from "@/lib/client/theme/theme-storage";

const LABELS: Record<ThemePreference, string> = {
  dark: "Dark mode",
  light: "Light mode",
  system: "System theme",
};

function SunIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

function MoonIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function MonitorIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export function ThemeToggle({ className = "" }: { className?: string }) {
  const { preference, cyclePreference } = useTheme();
  const Icon = preference === "light" ? SunIcon : preference === "system" ? MonitorIcon : MoonIcon;

  return (
    <button
      type="button"
      className={`theme-icon-btn ${className}`}
      onClick={cyclePreference}
      title={`${LABELS[preference]} — click to change`}
      aria-label={LABELS[preference]}
    >
      <Icon className="h-[1.15rem] w-[1.15rem]" />
    </button>
  );
}
