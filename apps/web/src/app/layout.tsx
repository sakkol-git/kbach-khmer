import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/kantumruy-pro";
import "../../../../design/tokens.css";
import "./globals.css";

import { LanguagePreview } from "../components/LanguagePreview";
import { SiteNav } from "../components/SiteNav";
import { Rosette } from "../components/Rosette";

import { THEME_INIT_SCRIPT } from "../lib/theme";
import { LIBRARY_VERSION } from "../lib/version";

export const metadata: Metadata = {
  title: {
    default: "KhmerCanvas — Khmer design assets for digital interfaces (pre-release)",
    template: "%s · KhmerCanvas",
  },
  description:
    "Pre-release design assets for Khmer interfaces. The first collection, Kbach Khmer, covers borders and icons. The catalog shows geometric samples and assets published through a local submission workflow.",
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
        <LanguagePreview>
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
                className="inline-flex items-center gap-2 text-base font-bold tracking-[-0.01em] whitespace-nowrap text-fg no-underline hover:no-underline min-[401px]:text-lg"
                aria-label="KhmerCanvas home"
              >
                {/* No Khmer-script wordmark: none has been reviewed for this name (document 10). */}
                <Rosette className="size-8 text-accent-text" />
                <span>KhmerCanvas</span>
              </Link>
              <SiteNav />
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
                  Preview v{LIBRARY_VERSION} · Kbach Khmer includes sample borders and icons. The
                  package is not yet on npm.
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
                  About the samples
                </Link>
              </nav>
            </div>
          </footer>
        </LanguagePreview>
      </body>
    </html>
  );
}
