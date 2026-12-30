"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../components/Link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { cx } from "../../components/ui";
import { DOCS_PAGES, type DocsPageKey } from "./pages";

/** Whether a page belongs to a guide, like one study to the studies. */
function isInside(pathname: string, href: string): boolean {
  return href !== "/docs" && pathname.startsWith(`${href}/`);
}

/**
 * Every guide, with the sections of the open one, joined by a rail that steps
 * with the depth.
 */
function Contents({ onOpen = () => undefined }: { readonly onOpen?: () => void }) {
  const t = useTranslations("docsNav");
  const pathname = usePathname();
  const rows = DOCS_PAGES.flatMap(({ href, key, sections }) => {
    const open = pathname === href;
    return [
      {
        href,
        title: t(`page.${key}`),
        nested: false,
        current: open || isInside(pathname, href),
      },
      ...(open
        ? sections.map((section) => ({
            href: `#${section.id}`,
            title:
              section.name === undefined ? (
                t(`section.${section.id}`)
              ) : (
                <span lang="en">{section.name}</span>
              ),
            nested: true,
            current: false,
          }))
        : []),
    ];
  });
  return (
    <ol className="rail">
      {rows.map((row, index) => {
        const before = rows[index - 1]?.nested ?? false;
        return (
          <li
            key={row.href}
            className={cx(
              row.nested && "nested",
              row.nested && !before && "step-in",
              !row.nested && before && "step-out",
            )}
          >
            {row.nested ? (
              <a href={row.href} onClick={onOpen}>
                {row.title}
              </a>
            ) : (
              <Link
                href={row.href}
                aria-current={row.current ? (row.href === pathname ? "page" : "true") : undefined}
                onClick={onOpen}
              >
                {row.title}
              </Link>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function DocsNav() {
  const t = useTranslations("docsNav");
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const page = DOCS_PAGES.find(({ href }) => href === pathname || isInside(pathname, href));
  return (
    <div className="docs-nav">
      <details ref={menu} className="rounded-panel border border-border px-4 lg:hidden">
        <summary className="cursor-pointer py-3 text-small font-medium">
          {page ? t("open", { page: t(`page.${page.key}`) }) : t("title")}
        </summary>
        <nav aria-label={t("title")} className="pt-1 pb-4">
          <Contents
            onOpen={() => {
              if (menu.current) menu.current.open = false;
            }}
          />
        </nav>
      </details>
      <nav className="hidden lg:block" aria-labelledby="toc-title">
        <h2 id="toc-title" className="mb-3 text-small">
          {t("title")}
        </h2>
        <Contents />
      </nav>
    </div>
  );
}

/** The guides about one kind of piece, and where the catalog has all of that kind. */
const KINDS = {
  borders: "/catalog?category=border",
  patterns: "/catalog?category=pattern",
  icons: "/catalog?category=icon",
  loaders: "/catalog?category=loader",
} as const;
const isKind = (key: DocsPageKey): key is keyof typeof KINDS => key in KINDS;

/** The end of a guide: the pieces it is about, and the next guide. */
export function DocsNext() {
  const t = useTranslations("docsNav");
  const pathname = usePathname();
  const at = DOCS_PAGES.findIndex(({ href }) => href === pathname);
  const page = DOCS_PAGES[at];
  if (!page) return null;
  const next = DOCS_PAGES[at + 1];
  if (!next && !isKind(page.key)) return null;
  const link = "inline-flex min-h-control items-center";
  return (
    <nav
      aria-label={t("after.title")}
      className="flex flex-wrap gap-x-8 border-t border-border-subtle pt-4"
    >
      {isKind(page.key) ? (
        <Link href={KINDS[page.key]} className={link}>
          {t(`after.all.${page.key}`)}
        </Link>
      ) : null}
      {next ? (
        <Link href={next.href} className={link}>
          {t("after.next", { page: t(`page.${next.key}`) })}
        </Link>
      ) : null}
    </nav>
  );
}
