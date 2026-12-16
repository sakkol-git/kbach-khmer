"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { WORKFLOW_VIEWS } from "../../lib/workflow/model";

/**
 * Switches between the studio's workflow views. These are screens for each
 * step of the workflow, not identities: there is no sign-in, and every view
 * and operation is open to anyone who can reach this development setup.
 */
export function StudioNav() {
  const pathname = usePathname();
  return (
    <div className="grid gap-2 border-b border-border-subtle pb-3">
      <nav className="flex flex-wrap items-center gap-1" aria-label="Workflow views">
        <Link
          href="/studio"
          aria-current={pathname === "/studio" ? "page" : undefined}
          className="rounded-md px-2 py-2 text-xs font-medium text-fg-muted no-underline hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg sm:px-3 sm:text-sm"
        >
          Overview
        </Link>
        {WORKFLOW_VIEWS.map((view) => {
          const active = pathname === view.href || pathname.startsWith(`${view.href}/`);
          return (
            <Link
              key={view.id}
              href={view.href}
              aria-current={active ? "page" : undefined}
              className="rounded-md px-2 py-2 text-xs font-medium text-fg-muted no-underline hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg sm:px-3 sm:text-sm"
            >
              {{ designer: "Design", reviewer: "Review", publisher: "Publish" }[view.id]}
            </Link>
          );
        })}
      </nav>
      <p className="text-xs text-fg-muted">
        Local only · No sign-in. Anyone can edit, review and publish.
        <span className="hidden sm:inline">
          {" "}
          Changes use <code>local-dev</code>.
        </span>
      </p>
    </div>
  );
}
