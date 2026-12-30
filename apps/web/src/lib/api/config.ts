/**
 * Where the KhmerCanvas API (apps/api) runs.
 *
 * One setting for both the browser (studio screens) and the server (public
 * catalog pages): `NEXT_PUBLIC_KHMERCANVAS_API_URL`, default
 * `http://localhost:8085`. Next.js inlines `NEXT_PUBLIC_` values into the
 * browser bundle at build time, so a production build must be built with the
 * value it will use. The API's CORS setting must allow the website's origin
 * (`http://localhost:3000` by default).
 */
export const DEFAULT_API_URL = "http://localhost:8085";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_KHMERCANVAS_API_URL?.trim() || DEFAULT_API_URL
).replace(/\/+$/, "");

/**
 * A demo site: `NEXT_PUBLIC_KHMERCANVAS_DEMO=true`, for an API that runs with
 * its `demo` profile. Its reviews are called test reviews, never verifications,
 * and Studio is reached through this website.
 */
export const DEMO_SITE = process.env.NEXT_PUBLIC_KHMERCANVAS_DEMO === "true";

/** What the API calls a recorded cultural approval: a demo's are only tests. */
export const RECORDED_REVIEW = DEMO_SITE ? "test-review" : "approved";

/**
 * Where the browser sends Studio requests. On a demo site that is the website's
 * own address, which next.config.ts forwards to the API: the website and the
 * API are different sites there, and browsers keep Studio's sign-in cookie
 * within one site.
 */
export const STUDIO_BASE_URL = DEMO_SITE ? "" : API_BASE_URL;

/**
 * The forwarding rules a demo site needs. Each area has one rule for its own
 * address and one for everything below it. A single `:path*` rule would cover
 * both, but Vercel then forwards the area's own address with a slash at the
 * end, which the API does not know.
 */
export function studioForwarding(api: string) {
  return ["studio", "applications", "sources"].flatMap((area) => [
    { source: `/api/${area}`, destination: `${api}/api/${area}` },
    { source: `/api/${area}/:path+`, destination: `${api}/api/${area}/:path+` },
  ]);
}
