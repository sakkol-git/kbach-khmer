import type { Metadata, Viewport } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "../components/Link";
import type { ReactNode } from "react";

import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/kantumruy-pro";
import "@fontsource/moul/khmer.css";
import "../../../../design/tokens.css";
import "./globals.css";

import { ClientMessages } from "../components/ClientMessages";
import { SiteNav } from "../components/SiteNav";
import { Rosette } from "../components/Rosette";

import { SIDE_INIT_SCRIPT } from "../lib/catalog-side";
import { THEME_INIT_SCRIPT } from "../lib/theme";
import { LIBRARY_VERSION } from "../lib/version";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.meta");
  return {
    title: { default: t("title"), template: "%s · KhmerCanvas" },
    description: t("description"),
    openGraph: { siteName: "KhmerCanvas", type: "website" },
    twitter: { card: "summary_large_image" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fdfdfc" }, // --neutral-1
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" }, // --neutral-1
  ],
};

const FOOTER_LINKS = [
  ["/catalog", "nav.catalog"],
  ["/docs", "footer.documentation"],
  ["/docs/studies", "footer.studies"],
] as const;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("shell");
  return (
    <html lang={await getLocale()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + SIDE_INIT_SCRIPT }} />
      </head>
      <body>
        <ClientMessages>
          <a
            className="absolute -top-24 left-4 z-60 rounded-control bg-action px-4 py-2 font-medium text-on-action no-underline focus:top-4"
            href="#main"
          >
            {t("skipToContent")}
          </a>
          <header className="site-header sticky top-0 z-10 border-b border-border-subtle bg-bg/82 backdrop-blur-md backdrop-saturate-150">
            <div className="flex min-h-header container-page items-center gap-2 sm:gap-6">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-body font-semibold whitespace-nowrap text-fg no-underline hover:no-underline"
                aria-label={t("homeLink")}
              >
                {/* No Khmer-script wordmark: none has been reviewed for this name (document 10). */}
                <Rosette className="size-8 text-fg" />
                {/* With large text on a phone, the menu button needs this room. */}
                <span className="max-[15rem]:sr-only">KhmerCanvas</span>
              </Link>
              <SiteNav />
            </div>
          </header>
          <main id="main" tabIndex={-1} className="flex-1">
            {children}
          </main>
          <footer className="border-t border-border-subtle py-12 text-small text-fg-muted lg:py-16">
            <div className="grid container-page gap-x-16 gap-y-10 md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)]">
              <div className="grid content-start gap-3">
                <strong className="text-subheading text-fg">KhmerCanvas</strong>
                <p>{t("footer.summary", { version: LIBRARY_VERSION })}</p>
              </div>
              <div className="grid content-start gap-3">
                <strong className="text-fg">{t("footer.licensing")}</strong>
                <p>{t("footer.licensingText")}</p>
              </div>
              <nav className="grid content-start" aria-label={t("footer.label")}>
                <strong className="pb-1 text-fg">{t("footer.explore")}</strong>
                {FOOTER_LINKS.map(([href, label]) => (
                  <Link
                    key={href}
                    href={href}
                    className="w-fit py-2 text-fg-muted no-underline hover:text-fg hover:underline"
                  >
                    {t(label)}
                  </Link>
                ))}
              </nav>
            </div>
          </footer>
        </ClientMessages>
      </body>
    </html>
  );
}
