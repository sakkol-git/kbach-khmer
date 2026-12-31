import { isApiError, type LaunchTicket } from "../../lib/api/client";

/** `rejected`: MEAKEA refused KhmerCanvas itself, so only the team can fix it. */
export type LaunchFailure = "noAccess" | "expired" | "rejected" | "failed";

export function launchFailureOf(error: unknown): LaunchFailure {
  if (!isApiError(error)) return "failed";
  if (error.code === "IDENTITY_REJECTED") return "rejected";
  if (error.status === 403) return "noAccess";
  return error.status === 401 ? "expired" : "failed";
}

/**
 * The launch code that MEAKEA added to this page's address (`?code=…&appId=…`).
 * It is removed from the address at once, so that it does not stay in the
 * history and a reload does not send a used code again.
 */
export function takeLaunchTicket(): LaunchTicket | null {
  const url = new URL(window.location.href);
  const code = url.searchParams.get("code");
  const appId = url.searchParams.get("appId");
  if (!code || !appId) return null;
  url.searchParams.delete("code");
  url.searchParams.delete("appId");
  window.history.replaceState(window.history.state, "", url);
  return { code, appId };
}
