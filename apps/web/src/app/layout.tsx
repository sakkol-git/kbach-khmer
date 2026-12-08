import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/kantumruy-pro";
import "../../../../design/tokens.css";
import "./globals.css";

import { SiteNav } from "../components/SiteNav";
import { badgeClass } from "../components/ui";
import { ThemeToggle } from "../components/ThemeToggle";
import { THEME_INIT_SCRIPT } from "../lib/theme";
import { LIBRARY_VERSION } from "../lib/version";

export const metadata: Metadata = {
  title: {
    default: "KhmerCanvas — Khmer design assets for digital interfaces (pre-release)",
    template: "%s · KhmerCanvas",
  },
  description:
    "Pre-release design assets for Khmer interfaces. The first collection, Kbach Khmer, is a library of ornamental borders; the catalog shows development fixtures and assets published through a local submission workflow.",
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
        <a
          className="absolute top-[-100px] left-4 z-60 rounded-md bg-accent px-4 py-2 font-semibold text-on-accent no-underline focus:top-4 focus:ring-accent-text"
          href="#main"
        >
          Skip to content
        </a>
        <header className="sticky top-0 z-10 border-b border-border-subtle bg-bg/82 backdrop-blur-md backdrop-saturate-150">
          <div className="container-page flex min-h-16 flex-wrap items-center gap-x-2 gap-y-1 py-2 sm:gap-x-6">
            <Link
              href="/"
              className="inline-flex items-baseline gap-2 text-base font-bold tracking-[-0.01em] whitespace-nowrap text-fg no-underline hover:no-underline min-[401px]:text-lg"
              aria-label="KhmerCanvas home"
            >
              {/* No Khmer-script wordmark: none has been reviewed for this name (document 10). */}
              <span>KhmerCanvas</span>
            </Link>
            <SiteNav />
            <div className="flex items-center gap-3">
              <span className="hidden sm:block">
                <span className={badgeClass("warning")}>v{LIBRARY_VERSION} · pre-release</span>
              </span>
              <ThemeToggle />
            </div>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="block min-h-[60vh]">
          {children}
        </main>
        <footer className="border-t border-border-subtle bg-surface py-10 text-sm text-fg-muted">
          <div className="container-page grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
            <div className="grid gap-4">
              <strong className="font-semibold text-fg">KhmerCanvas</strong>
              <p>
                Pre-release. The first collection is Kbach Khmer, a library of ornamental borders.
                The package is not published. The catalog shows development test fixtures and, when
                the local API is running, assets published through the submission workflow. No Khmer
                artwork has been culturally reviewed or released yet.
              </p>
            </div>
            <div className="grid gap-4">
              <strong className="font-semibold text-fg">Licensing</strong>
              <p>
                Code and artwork licensing have not been decided by the project. Nothing on this
                site grants reuse rights.
              </p>
            </div>
            <nav className="grid content-start gap-2" aria-label="Footer">
              <strong className="font-semibold text-fg">Explore</strong>
              <Link href="/catalog" className="w-fit text-fg-muted hover:text-fg">
                Catalog
              </Link>
              <Link href="/docs" className="w-fit text-fg-muted hover:text-fg">
                Documentation
              </Link>
              <Link href="/docs#fixtures" className="w-fit text-fg-muted hover:text-fg">
                About the development fixtures
              </Link>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
