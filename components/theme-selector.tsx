"use client";

import { useSyncExternalStore } from "react";

const key = "gm-coffee-theme";
const change = "gm-coffee-theme-change";
type Theme = "system" | "light" | "dark";
let current: Theme = "system";

function preference(): Theme {
  try {
    const stored = localStorage.getItem(key);
    return stored === "dark" || stored === "light" ? stored : "system";
  } catch {
    return current;
  }
}

function subscribe(update: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  function apply() {
    const theme = preference();
    document.documentElement.dataset.theme = theme === "dark" || (theme === "system" && media.matches)
      ? "dark" : "light";
    update();
  }
  media.addEventListener("change", apply);
  window.addEventListener(change, apply);
  window.addEventListener("storage", apply);
  return () => {
    media.removeEventListener("change", apply);
    window.removeEventListener(change, apply);
    window.removeEventListener("storage", apply);
  };
}

export function ThemeSelector() {
  const theme = useSyncExternalStore(subscribe, preference, () => "system");
  return (
    <label className="inline-flex min-h-11 items-center rounded-md border border-current/20 px-1.5 sm:px-2">
      <span className="sr-only">Theme</span>
      <select aria-label="Theme" className="min-h-10 max-w-18 bg-transparent text-sm" value={theme} onChange={(event) => {
        current = event.target.value as Theme;
        try { localStorage.setItem(key, current); } catch { /* The current tab still updates. */ }
        window.dispatchEvent(new Event(change));
      }}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
