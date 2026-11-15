import { vars } from "nativewind";

// Matches DESIGN_SYSTEM.md §2 exactly. Do not hard-code hex elsewhere.
export const lightVars = vars({
  "--color-bg": "#F8FAFC",
  "--color-surface": "#FFFFFF",
  "--color-surface-2": "#F1F5F9",
  "--color-border": "#E2E8F0",
  "--color-fg": "#0F172A",
  "--color-fg-muted": "#475569",
  "--color-primary": "#4F46E5",
  "--color-primary-fg": "#FFFFFF",
  "--color-success": "#16A34A",
  "--color-success-soft": "#DCFCE7",
  "--color-warning": "#D97706",
  "--color-warning-soft": "#FEF3C7",
  "--color-danger": "#DC2626",
  "--color-danger-soft": "#FEE2E2",
});

export const darkVars = vars({
  "--color-bg": "#0B1020",
  "--color-surface": "#121935",
  "--color-surface-2": "#1A2244",
  "--color-border": "#273056",
  "--color-fg": "#E8ECFF",
  "--color-fg-muted": "#9AA6D1",
  "--color-primary": "#818CF8",
  "--color-primary-fg": "#0B1020",
  "--color-success": "#4ADE80",
  "--color-success-soft": "#0F2E1D",
  "--color-warning": "#FBBF24",
  "--color-warning-soft": "#33260A",
  "--color-danger": "#F87171",
  "--color-danger-soft": "#3A1212",
});