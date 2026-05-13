"use client";

import * as React from "react";

type Theme = "dark" | "light" | "system";

interface ThemeProviderProps {
  children: React.ReactNode;
  attribute?: string;
  defaultTheme?: Theme;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
  storageKey?: string;
  enableColorScheme?: boolean;
}

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: string;
  themes: string[];
  systemTheme?: string;
}

const ThemeContext = React.createContext<ThemeContextType>({
  theme: "system",
  setTheme: () => {},
  resolvedTheme: "light",
  themes: ["light", "dark", "system"],
});

function getSystemTheme(): "dark" | "light" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyThemeToRoot(resolved: "dark" | "light", attribute: string, enableColorScheme: boolean) {
  const root = document.documentElement;
  if (attribute === "class") {
    root.classList.remove("light", "dark");
    if (resolved) root.classList.add(resolved);
  } else {
    root.setAttribute(attribute, resolved);
  }
  if (enableColorScheme) {
    root.style.colorScheme = resolved;
  }
}

export function ThemeProvider({
  children,
  attribute = "data-theme",
  defaultTheme = "system",
  enableSystem = true,
  storageKey = "theme",
  enableColorScheme = true,
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(() => {
    if (typeof window === "undefined") return defaultTheme;
    try {
      const keys = ["student-theme", "teacher-theme", storageKey];
      for (const k of keys) {
        const v = localStorage.getItem(k);
        if (v) return v as Theme;
      }
    } catch {}
    return defaultTheme;
  });

  const resolveTheme = React.useCallback(
    (t: Theme): "dark" | "light" => (enableSystem && t === "system" ? getSystemTheme() : (t === "system" ? "light" : t)),
    [enableSystem]
  );

  React.useLayoutEffect(() => {
    applyThemeToRoot(resolveTheme(theme), attribute, enableColorScheme);
  }, [theme, attribute, enableColorScheme, resolveTheme]);

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (theme === "system") {
        applyThemeToRoot(getSystemTheme(), attribute, enableColorScheme);
      }
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [theme, attribute, enableColorScheme]);

  React.useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue) {
        setThemeState(e.newValue as Theme);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, [storageKey]);

  const setTheme = React.useCallback(
    (newTheme: Theme) => {
      setThemeState(newTheme);
      try {
        localStorage.setItem(storageKey, newTheme);
      } catch {}
    },
    [storageKey]
  );

  const resolvedTheme = resolveTheme(theme);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        resolvedTheme,
        themes: enableSystem ? ["light", "dark", "system"] : ["light", "dark"],
        systemTheme: enableSystem ? getSystemTheme() : undefined,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return React.useContext(ThemeContext);
}
