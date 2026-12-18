"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";

type Theme = "light" | "dark";

const STORAGE_KEY = "hiram-theme";
const CHANGE_EVENT = "hiram-theme-change";

function currentTheme(): Theme {
  const attribute = document.documentElement.getAttribute("data-theme");
  if (attribute === "light" || attribute === "dark") return attribute;
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

function subscribe(callback: () => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: light)");
  const onMediaChange = (): void => callback();
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);
  media.addEventListener("change", onMediaChange);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
    media.removeEventListener("change", onMediaChange);
  };
}

function getServerSnapshot(): null {
  return null;
}

function applyTheme(next: Theme) {
  document.documentElement.setAttribute("data-theme", next);
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Storage can be unavailable; the attribute still applies for this page.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function toggleColorTheme() {
  const next: Theme = currentTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
}

export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(
    subscribe,
    currentTheme,
    getServerSnapshot,
  );

  const nextTheme: Theme = theme === "light" ? "dark" : "light";
  const accessibleLabel = theme
    ? `Current theme: ${theme}. Switch to ${nextTheme} theme.`
    : "Switch color theme.";

  return (
    <button
      aria-label={accessibleLabel}
      className="theme-toggle"
      onClick={toggleColorTheme}
      title={theme ? `Current theme: ${theme}` : "Switch color theme"}
      type="button"
    >
      {theme === "light" ? (
        <Moon aria-hidden="true" size={18} strokeWidth={2} />
      ) : (
        <Sun aria-hidden="true" size={18} strokeWidth={2} />
      )}
      <span className="theme-toggle-label">
        {theme === null ? "Theme" : theme === "light" ? "Light" : "Dark"}
      </span>
    </button>
  );
}
