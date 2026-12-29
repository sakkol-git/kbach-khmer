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
 * its `demo` profile. Every page says that its content is test data, and Studio
 * is reached through this website.
 */
export const DEMO_SITE = process.env.NEXT_PUBLIC_KHMERCANVAS_DEMO === "true";

/**
 * Where the browser sends Studio requests. On a demo site that is the website's
 * own address, which next.config.ts forwards to the API: the website and the
 * API are different sites there, and browsers keep Studio's sign-in cookie
 * within one site.
 */
export const STUDIO_BASE_URL = DEMO_SITE ? "" : API_BASE_URL;
