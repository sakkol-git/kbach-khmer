"use client";

import { useEffect, useRef, useState } from "react";
import { buttonClass } from "./ui";

interface CopyButtonProps {
  readonly text: string;
  /** What is copied, for the accessible name, e.g. "JavaScript code". */
  readonly label: string;
}

type CopyState = "idle" | "copied" | "failed";

export function CopyButton({ text, label }: CopyButtonProps) {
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
        className={buttonClass("ghost", "sm")}
        onClick={copy}
        aria-label={`Copy ${label}`}
      >
        {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}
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
