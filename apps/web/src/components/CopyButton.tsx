"use client";

import { useTranslations } from "next-intl";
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

/** The older way to copy, for browsers inside other apps that refuse the clipboard. */
function copyByCommand(text: string): boolean {
  let done = false;
  function fill(event: ClipboardEvent) {
    event.preventDefault();
    event.clipboardData?.setData("text/plain", text);
    done = event.clipboardData !== null;
  }
  document.addEventListener("copy", fill, { once: true });
  const allowed = document.execCommand("copy");
  document.removeEventListener("copy", fill);
  return allowed && done;
}

export function CopyButton({
  text,
  disabled,
  label,
  children,
  variant = "ghost",
  size = "compact",
  className,
}: CopyButtonProps) {
  const t = useTranslations("shell.copy");
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState(copyByCommand(text) ? "copied" : "failed");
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
        aria-label={children ? undefined : t("named", { label })}
      >
        {state === "copied"
          ? t("copied")
          : state === "failed"
            ? t("failed")
            : (children ?? t("action"))}
      </button>
      <span className="sr-only" role="status">
        {state === "copied"
          ? t("copiedStatus", { label })
          : state === "failed"
            ? t("failedStatus", { label })
            : ""}
      </span>
    </>
  );
}
