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
  return (
    <div
      role="alert"
      className="grid gap-1 rounded-lg border-2 border-danger bg-surface-raised px-5 py-4 text-sm"
    >
      <strong className="text-danger-text">{what} could not be loaded</strong>
      <span>{detail}</span>
      <span className="text-fg-muted">
        The catalog API is expected at <code>{API_BASE_URL}</code>. Reload the page to try again.
      </span>
    </div>
  );
}
