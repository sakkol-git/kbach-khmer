"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { buttonClass } from "./ui";
import { API_BASE_URL } from "../lib/api/config";

/**
 * One quiet line on public pages when the catalog API cannot answer. Published assets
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
      role="status"
      className="flex flex-wrap items-center gap-x-3 pt-4 text-small text-fg-muted"
    >
      <span>{what} could not be loaded.</span>
      <button
        type="button"
        disabled={pending}
        className={buttonClass("ghost", "compact", "-ml-3")}
        onClick={() => start(() => router.refresh())}
      >
        {pending ? "Retrying…" : "Try again"}
      </button>
      <details>
        <summary className="cursor-pointer">Technical details</summary>
        <span>{detail}</span>
        <span className="text-fg-muted">
          The catalog API is expected at <code>{API_BASE_URL}</code>. Reload the page to try again.
        </span>
      </details>
    </div>
  );
}
