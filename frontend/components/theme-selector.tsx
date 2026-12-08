"use client";

import { useSyncExternalStore } from "react";

const key = "gm-coffee-theme";
const event = "coffee-theme-change";

export function subscribeTheme(update: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(event, update);
  window.addEventListener("storage", update);
  media.addEventListener("change", update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener("storage", update);
    media.removeEventListener("change", update);
  };
}

function preference() {
  try {
    const value = localStorage.getItem(key);
    return value === "light" || value === "dark" ? value : "system";
  } catch { return "system"; }
}

export function activeTheme() {
  const explicit = document.documentElement.dataset.theme;
  return explicit === "dark" || (!explicit && matchMedia("(prefers-color-scheme: dark)").matches) ? "dark" : "light";
}

export function ThemeSelector() {
  const value = useSyncExternalStore(subscribeTheme, preference, () => "system");
  return <label className="inline-flex min-h-11 items-center gap-1 rounded-md bg-muted px-2">
    <span aria-hidden="true">{value === "light" ? "☀" : value === "dark" ? "☾" : "▣"}</span>
    <span className="sr-only">រូបរាង · Theme</span>
    <select className="min-h-11 text-sm" value={value} onChange={(e) => {
      const theme = e.target.value;
      if (theme === "system") delete document.documentElement.dataset.theme;
      else document.documentElement.dataset.theme = theme;
      try { localStorage.setItem(key, theme); } catch { /* Current tab still updates. */ }
      window.dispatchEvent(new Event(event));
    }}>
      <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
    </select>
  </label>;
}
