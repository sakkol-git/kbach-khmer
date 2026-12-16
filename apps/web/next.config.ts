import { resolve } from "node:path";
import type { NextConfig } from "next";

// The workspace root, so the app can import the shared design tokens in
// /design and resolve the workspace `kbach-khmer` package.
const workspaceRoot = resolve(process.cwd(), "../..");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  devIndicators: false,
  outputFileTracingRoot: workspaceRoot,
  turbopack: { root: workspaceRoot },
};

export default nextConfig;
