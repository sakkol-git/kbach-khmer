import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/kantumruy-pro";
import "../../../../design/tokens.css";
import "./globals.css";

import { SiteNav } from "../components/SiteNav";
import { ThemeToggle } from "../components/ThemeToggle";
import { THEME_INIT_SCRIPT } from "../lib/theme";
import { LIBRARY_VERSION } from "../lib/version";

export const metadata: Metadata = {
  title: {
    default: "Kbach Khmer — ornament for digital interfaces (pre-release)",
    template: "%s · Kbach Khmer",
  },
  description:
    "Pre-release library and catalog for applying Khmer ornament to digital interfaces. The current catalog contains development test fixtures only.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfdfc" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <div className="container site-header__inner">
            <Link href="/" className="brand" aria-label="Kbach Khmer home">
              <span>Kbach Khmer</span>
              {/* Wordmark spelling pending documentation-lead review (document 10). */}
              <span className="brand__km" lang="km">
                ក្បាច់ខ្មែរ
              </span>
            </Link>
            <SiteNav />
            <div className="header-meta">
              <span className="badge badge--warning">v{LIBRARY_VERSION} · pre-release</span>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <footer className="site-footer">
          <div className="container site-footer__inner">
            <div className="stack">
              <strong className="footer-title">Kbach Khmer</strong>
              <p>
                Pre-release. The package is not published, and the catalog contains development test
                fixtures only. No Khmer artwork has been reviewed or released yet.
              </p>
            </div>
            <div className="stack">
              <strong className="footer-title">Licensing</strong>
              <p>
                Code and artwork licensing have not been decided by the project. Nothing on this
                site grants reuse rights.
              </p>
            </div>
            <nav className="stack footer-links" aria-label="Footer">
              <strong className="footer-title">Explore</strong>
              <Link href="/catalog">Catalog</Link>
              <Link href="/docs">Documentation</Link>
              <Link href="/docs#fixtures">About the development fixtures</Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
