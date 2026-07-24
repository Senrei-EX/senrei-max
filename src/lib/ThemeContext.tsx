import React, { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

export type ThemeMode = "light" | "dark" | "system";
export type AccentPalette = "emerald" | "rose" | "violet" | "blue" | "amber";

interface ThemeContextValue {
  /** User's preferred mode — may be "system" */
  mode: ThemeMode;
  /** The resolved effective theme (always "light" or "dark") */
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
  accent: AccentPalette;
  setAccent: (accent: AccentPalette) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function getStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  const stored = localStorage.getItem("senrei-theme");
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return "system";
}

function getStoredAccent(): AccentPalette {
  if (typeof window === "undefined") return "emerald";
  const stored = localStorage.getItem("senrei-accent");
  if (stored === "rose" || stored === "violet" || stored === "blue" || stored === "amber" || stored === "emerald") {
    return stored;
  }
  return "emerald";
}

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function resolveTheme(mode: ThemeMode): "light" | "dark" {
  return mode === "system" ? getSystemTheme() : mode;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(getStoredMode);
  const [accent, setAccentState] = useState<AccentPalette>(getStoredAccent);
  const [systemDark, setSystemDark] = useState(getSystemTheme);

  /* Persist & apply mode */
  useEffect(() => {
    const resolved = resolveTheme(mode);
    document.documentElement.setAttribute("data-theme", resolved);
    localStorage.setItem("senrei-theme", mode);
  }, [mode]);

  /* Persist & apply accent */
  useEffect(() => {
    document.documentElement.setAttribute("data-accent", accent);
    localStorage.setItem("senrei-accent", accent);
  }, [accent]);

  /* Listen for OS scheme changes */
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches ? "dark" : "light");
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  /* Apply system-driven changes immediately */
  useEffect(() => {
    if (mode === "system") {
      document.documentElement.setAttribute("data-theme", systemDark);
    }
  }, [systemDark, mode]);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
  }, []);

  const setAccent = useCallback((a: AccentPalette) => {
    setAccentState(a);
  }, []);

  const resolved = mode === "system" ? systemDark : mode;

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode, accent, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
