"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { darkPreference, themeKey, type Theme } from "@/lib/theme";

let memoryTheme: Theme | undefined;

function preference(): Theme | undefined {
  if (memoryTheme) return memoryTheme;
  try {
    const saved = window.localStorage.getItem(themeKey);
    return saved === "light" || saved === "dark" ? saved : undefined;
  } catch {
    return undefined;
  }
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const system = window.matchMedia(darkPreference);
    function sync() {
      const theme = preference() ?? (system.matches ? "dark" : "light");
      document.documentElement.dataset.theme = theme;
      setDark(theme === "dark");
    }
    function syncStorage(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) {
        memoryTheme = undefined;
        sync();
      }
    }
    sync();
    system.addEventListener("change", sync);
    window.addEventListener("storage", syncStorage);
    return () => {
      system.removeEventListener("change", sync);
      window.removeEventListener("storage", syncStorage);
    };
  }, []);

  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    try {
      window.localStorage.setItem(themeKey, next);
      memoryTheme = undefined;
    }
    catch { memoryTheme = next; }
    document.documentElement.dataset.theme = next;
    setDark(next === "dark");
  }

  return (
    <button type="button" className="icon-button theme-toggle" aria-label="Dark mode" aria-pressed={dark}
      title={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggle}>
      <Moon className="theme-moon" size={20} aria-hidden="true" />
      <Sun className="theme-sun" size={21} aria-hidden="true" />
    </button>
  );
}
