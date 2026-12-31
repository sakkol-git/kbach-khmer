/**
 * Sends each request of a script as the person whose role it needs.
 *
 * Studio has no way in without sign-in, and nobody can review their own work, so
 * a script needs two people. Each opens Studio from MEAKEA in their own browser
 * profile. Copy the value of the `KC_STUDIO` cookie from each into:
 *
 *   KHMERCANVAS_DESIGNER_SESSION   a member with the Designer role
 *   KHMERCANVAS_REVIEWER_SESSION   another member with the Reviewer, Cultural
 *                                  reviewer and Publisher roles
 *
 * A session ends after 30 minutes without use, on sign-out and when the API restarts.
 * The scripts write test records, so this only accepts an API on this machine.
 */
const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];
const DECISION = /\/(approve|request-changes|cultural-review|publish|queues\/review)$/;

async function signedIn(base, variable, roles) {
  const cookie = process.env[variable];
  if (!cookie) throw new Error(`Set ${variable}: see apps/api/scripts/studio-team.mjs.`);
  const headers = { Cookie: `KC_STUDIO=${cookie}` };
  const response = await fetch(`${base}/api/studio/session`, { headers });
  if (!response.ok) throw new Error(`${base} answered ${response.status} for the Studio session.`);
  const { mode, member, csrfToken } = await response.json();
  if (mode !== "meakea") throw new Error(`Studio at ${base} is closed (mode "${mode}").`);
  if (!member) throw new Error(`${variable} is not a signed-in session. Sign in again.`);
  const missing = roles.filter((role) => !member.roles.includes(role));
  if (missing.length > 0)
    throw new Error(`${variable}: ${member.displayName} needs the roles ${missing.join(", ")}.`);
  return { id: member.id, headers: { ...headers, "X-CSRF-TOKEN": csrfToken } };
}

/** Returns the headers to add to a request for `path`. */
export async function studioTeam(base) {
  const { hostname } = new URL(base);
  if (!LOOPBACK.includes(hostname))
    throw new Error(`This writes test records, so it does not run against ${hostname}.`);
  const designer = await signedIn(base, "KHMERCANVAS_DESIGNER_SESSION", ["DESIGNER"]);
  const reviewer = await signedIn(base, "KHMERCANVAS_REVIEWER_SESSION", [
    "REVIEWER",
    "CULTURAL_REVIEWER",
    "PUBLISHER",
  ]);
  if (designer.id === reviewer.id)
    throw new Error("The two sessions belong to one person, who cannot review their own work.");
  return (path) => {
    const { pathname } = new URL(path, base);
    if (pathname.startsWith("/api/public/")) return {};
    return DECISION.test(pathname) ? reviewer.headers : designer.headers;
  };
}
