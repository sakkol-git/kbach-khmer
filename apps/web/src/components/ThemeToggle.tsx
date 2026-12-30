"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore, type ReactNode } from "react";
import { THEME_STORAGE_KEY, type Theme } from "../lib/theme";

const DARK_SYSTEM = "(prefers-color-scheme: dark)";
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  const system = window.matchMedia(DARK_SYSTEM);
  listeners.add(listener);
  system.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    system.removeEventListener("change", listener);
  };
}

/** The theme on screen: the visitor's choice, or the system's. */
function currentTheme(): Theme {
  const chosen = document.documentElement.getAttribute("data-theme");
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia(DARK_SYSTEM).matches ? "dark" : "light";
}

function applyTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
  const root = document.documentElement;
  // Hold transitions, or the buttons fade after the page has already changed.
  root.setAttribute("data-theme-switching", "");
  root.setAttribute("data-theme", theme);
  // Reading a style applies the new colors before transitions come back.
  void getComputedStyle(root).color;
  requestAnimationFrame(() => root.removeAttribute("data-theme-switching"));
  for (const listener of listeners) listener();
}

function Icon({ children }: { readonly children: ReactNode }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/**
 * Switches between light and dark. The button shows the theme it switches to.
 * globals.css picks which of the two that is, so it is right on first paint,
 * before this code runs.
 */
export function ThemeToggle() {
  const t = useTranslations("shell.theme");
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);
  const title = theme && (theme === "dark" ? t("toLight") : t("toDark"));
  return (
    <button
      type="button"
      className="touch-area grid size-control-compact cursor-pointer place-items-center rounded-control text-fg-muted transition-colors duration-(--duration-control) hover:bg-fill hover:text-fg"
      title={title ?? undefined}
      onClick={() => applyTheme(currentTheme() === "dark" ? "light" : "dark")}
    >
      <span className="in-light-theme">
        <Icon>
          <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />
        </Icon>
        <span className="sr-only">{t("toDark")}</span>
      </span>
      <span className="in-dark-theme">
        <Icon>
          <circle cx="8" cy="8" r="3" />
          <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
        </Icon>
        <span className="sr-only">{t("toLight")}</span>
      </span>
    </button>
  );
}
