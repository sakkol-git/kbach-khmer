"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/catalog", label: "Catalog", match: ["/catalog", "/assets"] },
  { href: "/docs", label: "Docs", match: ["/docs"] },
  { href: "/studio", label: "Studio", match: ["/studio"] },
] as const;

export function SiteNav() {
  const pathname = usePathname();
  return (
    <nav className="mr-auto flex gap-0 min-[401px]:gap-1" aria-label="Main">
      {LINKS.map((link) => {
        const active = link.match.some(
          (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
        );
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className="rounded-md px-2 py-2 text-sm font-medium text-fg-muted no-underline transition-colors duration-(--duration-fast) hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg min-[401px]:px-3"
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
