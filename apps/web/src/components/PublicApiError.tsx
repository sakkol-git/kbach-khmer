"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { buttonClass } from "./ui";
import { API_BASE_URL } from "../lib/api/config";

/**
 * Shown on public pages when the catalog API cannot answer. Published assets
 * are then not shown at all: nothing is substituted from fixtures or caches.
 */
export function PublicApiError({
  what,
  detail,
}: {
  readonly what: string;
  readonly detail: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center gap-3 rounded-panel border border-border bg-surface-raised px-4 py-3 text-small"
    >
      <strong className="text-danger-text">{what} could not be loaded</strong>
      <button
        type="button"
        disabled={pending}
        className={buttonClass("secondary", "compact")}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? "Retrying…" : "Try again"}
      </button>
      <details>
        <summary>Technical details</summary>
        <span>{detail}</span>
        <span className="text-fg-muted">
          The catalog API is expected at <code>{API_BASE_URL}</code>. Reload the page to try again.
        </span>
      </details>
    </div>
  );
}
