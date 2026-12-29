"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "./ui";

interface CopyButtonProps {
  readonly text: string;
  readonly disabled?: boolean;
  /** What is copied, for the accessible name, e.g. "JavaScript code". */
  readonly label: string;
  /** Visible text when idle. Defaults to "Copy", with `label` as the accessible name. */
  readonly children?: string;
  readonly variant?: ButtonVariant;
  readonly size?: ButtonSize;
  readonly className?: string;
}

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({
  text,
  disabled,
  label,
  children,
  variant = "ghost",
  size = "compact",
  className,
}: CopyButtonProps) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    timer.current = setTimeout(() => setState("idle"), 2000);
  }

  return (
    <>
      <button
        type="button"
        className={buttonClass(variant, size, className)}
        onClick={copy}
        disabled={disabled}
        // A visible label is already a full name; otherwise name what is copied.
        aria-label={children ? undefined : `Copy ${label}`}
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : (children ?? "Copy")}
      </button>
      <span className="sr-only" role="status">
        {state === "copied"
          ? `${label} copied to clipboard`
          : state === "failed"
            ? `Could not copy ${label}. Select the text and copy it manually.`
            : ""}
      </span>
    </>
  );
}
