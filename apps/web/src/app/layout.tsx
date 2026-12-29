import type { Metadata, Viewport } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/kantumruy-pro";
import "@fontsource/moul/khmer.css";
import "../../../../design/tokens.css";
import "./globals.css";

import { LanguagePreview } from "../components/LanguagePreview";
import { SiteNav } from "../components/SiteNav";
import { Rosette } from "../components/Rosette";

import { THEME_INIT_SCRIPT } from "../lib/theme";
import { DEMO_SITE } from "../lib/api/config";
import { LIBRARY_VERSION } from "../lib/version";

export const metadata: Metadata = {
  title: {
    default: "KhmerCanvas — Khmer design assets for digital interfaces (pre-release)",
    template: "%s · KhmerCanvas",
  },
  description:
    "Pre-release design assets for Khmer interfaces. The first collection, Kbach Khmer, covers borders and icons. The npm package includes AI-drawn ornament studies that no Khmer specialist has reviewed.",
  openGraph: { siteName: "KhmerCanvas", type: "website" },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfdfc" }, // --neutral-1
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" }, // --neutral-1
  ],
};

const FOOTER_LINKS = [
  ["/catalog", "Catalog"],
  ["/docs", "Documentation"],
  ["/docs/studies", "Ornament studies"],
] as const;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <LanguagePreview>
          <a
            className="absolute -top-24 left-4 z-60 rounded-control bg-action px-4 py-2 font-medium text-on-action no-underline focus:top-4"
            href="#main"
          >
            Skip to content
          </a>
          <header className="site-header sticky top-0 z-10 border-b border-border-subtle bg-bg/82 backdrop-blur-md backdrop-saturate-150">
            <div className="container-page flex min-h-header items-center gap-2 sm:gap-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-body font-semibold whitespace-nowrap text-fg no-underline hover:no-underline"
                aria-label="KhmerCanvas home"
              >
                {/* No Khmer-script wordmark: none has been reviewed for this name (document 10). */}
                <Rosette className="size-8 text-fg" />
                <span>KhmerCanvas</span>
              </Link>
              <SiteNav />
            </div>
          </header>
          {DEMO_SITE && (
            <p className="border-b border-border-subtle bg-warning-subtle py-2 text-small text-warning-text">
              <span className="container-page block">
                Demo site. Published pieces and their reviews are test records, not reviewed Khmer
                artwork.
              </span>
            </p>
          )}
          <main id="main" tabIndex={-1} className="flex-1">
            {children}
          </main>
          <footer className="border-t border-border-subtle py-12 text-small text-fg-muted lg:py-16">
            <div className="container-page grid gap-x-16 gap-y-10 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
              <div className="grid content-start gap-3">
                <strong className="text-subheading text-fg">KhmerCanvas</strong>
                <p>
                  Preview v{LIBRARY_VERSION}. Kbach Khmer includes unreviewed studies of Khmer
                  ornaments. The package is on npm as kbach-khmer.
                </p>
              </div>
              <div className="grid content-start gap-3">
                <strong className="text-fg">Licensing</strong>
                <p>
                  The kbach-khmer library uses the MIT License. Artwork has its own terms, shown on
                  each asset. Nothing else on this site grants reuse rights.
                </p>
              </div>
              <nav className="grid content-start" aria-label="Footer">
                <strong className="pb-1 text-fg">Explore</strong>
                {FOOTER_LINKS.map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    className="w-fit py-2 text-fg-muted no-underline hover:text-fg hover:underline"
                  >
                    {label}
                  </Link>
                ))}
              </nav>
            </div>
          </footer>
        </LanguagePreview>
      </body>
    </html>
  );
}
