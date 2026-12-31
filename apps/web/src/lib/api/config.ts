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
 * Whether Studio is reached through this website instead of the API's own
 * address. Browsers keep Studio's sign-in cookie within one site, so a live
 * site on another domain than its API needs
 * `NEXT_PUBLIC_KHMERCANVAS_FORWARD_STUDIO=true`.
 */
export const FORWARD_STUDIO = process.env.NEXT_PUBLIC_KHMERCANVAS_FORWARD_STUDIO === "true";

/**
 * Where the browser sends Studio requests. With {@link FORWARD_STUDIO} that is
 * the website's own address, which next.config.ts forwards to the API.
 */
export const STUDIO_BASE_URL = FORWARD_STUDIO ? "" : API_BASE_URL;

/**
 * The forwarding rules for {@link FORWARD_STUDIO}. Each area has one rule for its own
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
