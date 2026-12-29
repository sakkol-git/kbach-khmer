"use client";

import { useSyncExternalStore } from "react";
import { THEME_CHOICES, THEME_STORAGE_KEY, parseThemeChoice, type ThemeChoice } from "../lib/theme";

const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function readChoice(): ThemeChoice {
  try {
    return parseThemeChoice(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

function applyChoice(choice: ThemeChoice): void {
  try {
    if (choice === "system") localStorage.removeItem(THEME_STORAGE_KEY);
    else localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // Storage can be blocked; the theme still applies for this page view.
  }
  const root = document.documentElement;
  // Hold transitions, or the buttons fade after the page has already changed.
  root.setAttribute("data-theme-switching", "");
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  // Reading a style applies the new colors before transitions come back.
  void getComputedStyle(root).color;
  requestAnimationFrame(() => root.removeAttribute("data-theme-switching"));
  for (const listener of listeners) listener();
}

const LABELS: Record<ThemeChoice, string> = {
  system: "System theme",
  light: "Light theme",
  dark: "Dark theme",
};

function Icon({ choice }: { choice: ThemeChoice }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 16 16",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    focusable: false,
  };
  if (choice === "light") {
    return (
      <svg {...common}>
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
      </svg>
    );
  }
  if (choice === "dark") {
    return (
      <svg {...common}>
        <path d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="1.75" y="2.75" width="12.5" height="8.5" rx="1.5" />
      <path d="M5.5 14h5M8 11.25V14" />
    </svg>
  );
}

/** Three-way theme switch (system, light, dark). */
export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as ThemeChoice);
  return (
    <div className="inline-flex gap-1" role="group" aria-label="Color theme">
      {THEME_CHOICES.map((option) => (
        <button
          key={option}
          type="button"
          className="touch-area grid size-control-compact cursor-pointer place-items-center rounded-control text-fg-muted transition-colors duration-(--duration-control) hover:text-fg aria-pressed:bg-fill-active aria-pressed:text-fg"
          aria-pressed={choice === option}
          aria-label={LABELS[option]}
          title={LABELS[option]}
          onClick={() => applyChoice(option)}
        >
          <Icon choice={option} />
        </button>
      ))}
    </div>
  );
}
