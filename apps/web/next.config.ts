import { resolve } from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { API_BASE_URL, FORWARD_STUDIO, studioForwarding } from "./src/lib/api/config";

// The workspace root, so the app can import the shared design tokens in
// /design and resolve the workspace `kbach-khmer` package.
const workspaceRoot = resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
  // Such a site forwards Studio's requests to the API, so the sign-in cookie
  // belongs to the website (see src/lib/api/config.ts).
  rewrites: async () => (FORWARD_STUDIO ? studioForwarding(API_BASE_URL) : []),
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
