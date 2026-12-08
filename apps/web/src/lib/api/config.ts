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
