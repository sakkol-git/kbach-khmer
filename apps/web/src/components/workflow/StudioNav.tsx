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
    <div className="grid gap-3 border-b border-border-subtle pb-4">
      <nav className="flex flex-wrap items-center gap-1" aria-label="Workflow views">
        <Link
          href="/studio"
          aria-current={pathname === "/studio" ? "page" : undefined}
          className="rounded-md px-3 py-2 text-sm font-medium text-fg-muted no-underline hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg"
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
              className="rounded-md px-3 py-2 text-sm font-medium text-fg-muted no-underline hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg"
            >
              {view.label} view
            </Link>
          );
        })}
      </nav>
      <p className="text-xs text-fg-muted">
        Development setup without sign-in: these views are not accounts or permissions, and every
        operation is open. The API records every change as{" "}
        <code className="text-xs">local-dev</code>.
      </p>
    </div>
  );
}
