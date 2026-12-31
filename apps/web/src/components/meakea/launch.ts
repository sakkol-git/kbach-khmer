import type { LaunchTicket } from "../../lib/api/client";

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
