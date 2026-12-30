"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { KHMER_UI } from "../i18n/config";
import { LanguageSwitch } from "./LanguageSwitch";
import { ThemeToggle } from "./ThemeToggle";
import { Link } from "./Link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/catalog", label: "nav.catalog", match: ["/catalog", "/assets"] },
  { href: "/docs", label: "nav.docs", match: ["/docs"] },
  { href: "/studio", label: "nav.studio", match: ["/studio"] },
] as const;

export function SiteNav() {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);

  // Not on blur alone: Safari does not focus a tapped button, so there is no focus to lose.
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  return (
    <div
      ref={box}
      className="ml-auto flex items-center gap-2 sm:gap-5"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setOpen(false);
          menu.current?.focus();
        }
      }}
    >
      {/* Below 20rem, as on a folded phone or a zoomed page, only the menu fits. It has this link too. */}
      <Link
        className="flex min-h-control items-center px-2 text-small font-medium no-underline max-[20rem]:hidden sm:hidden"
        href="/catalog"
        onClick={() => setOpen(false)}
      >
        {t("nav.catalog")}
      </Link>
      <button
        ref={menu}
        type="button"
        aria-expanded={open}
        aria-controls="main-links"
        aria-label={t("nav.menu")}
        className="grid size-control place-items-center rounded-control border border-border sm:hidden"
        onClick={() => setOpen(!open)}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <path d={open ? "M4 4L16 16M4 16L16 4" : "M2 5H18M2 10H18M2 15H18"} />
        </svg>
      </button>
      <nav
        id="main-links"
        data-open={open || undefined}
        className="site-menu absolute inset-x-0 top-full gap-1 border-b border-border bg-bg p-4 shadow-float sm:static sm:flex sm:items-center sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
        aria-label={t("nav.main")}
      >
        {LINKS.map((link) => {
          const active = link.match.some(
            (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
          );
          return (
            <Link
              key={link.href}
              onClick={() => setOpen(false)}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className="flex min-h-control items-center rounded-control px-3 text-small font-medium text-fg-muted no-underline transition-colors duration-(--duration-press) hover:text-fg hover:no-underline has-[[data-pending]]:bg-fill has-[[data-pending]]:text-fg aria-[current=page]:bg-fill-active aria-[current=page]:text-fg sm:touch-area sm:min-h-control-compact"
            >
              {t(link.label)}
            </Link>
          );
        })}
        <div className="mt-2 flex flex-wrap gap-2 sm:mt-0 sm:ml-2">
          {KHMER_UI ? <LanguageSwitch /> : null}
          <ThemeToggle />
        </div>
      </nav>
    </div>
  );
}
