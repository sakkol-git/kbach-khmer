"use client";

import Link from "next/link";
import { useId } from "react";
import { DEMO_WORKFLOW_ENABLED } from "../../lib/workflow/flag";
import { ROLES, type Role } from "../../lib/workflow/model";
import { setRole, useHydrated, useRole } from "../../lib/workflow/store";
import { SELECT, cx } from "../ui";

const ROLE_HOME: Record<Role, { href: string; label: string }> = {
  designer: { href: "/studio/designer", label: "My submissions" },
  reviewer: { href: "/studio/review", label: "Review queue" },
  publisher: { href: "/studio/publish", label: "Publish queue" },
  visitor: { href: "/catalog", label: "Public catalog" },
};

/**
 * Development-only bar for the local workflow demonstration: says it is a
 * simulation and lets a teammate switch role. Not rendered in a production
 * build (see `flag.ts`), so visitors never see it.
 */
export function DemoBar() {
  const ids = useId();
  const role = useRole();
  const hydrated = useHydrated();
  if (!DEMO_WORKFLOW_ENABLED) return null;
  const home = ROLE_HOME[role];

  return (
    <div
      className="border-b border-warning-border bg-warning-subtle text-sm"
      role="region"
      aria-label="Demonstration workflow controls"
    >
      <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-2 py-2">
        <span>
          <strong className="text-warning-text">Demo workflow</strong>{" "}
          <span className="text-fg-muted">
            · local simulation in this browser, development only
          </span>
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor={`${ids}-role`} className="font-semibold">
            Acting as
          </label>
          <select
            id={`${ids}-role`}
            className={cx(SELECT, "min-h-9! w-auto! text-sm!")}
            value={hydrated ? role : "visitor"}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            {ROLES.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <nav aria-label="Demo workflow" className="flex flex-wrap gap-x-3 gap-y-1">
          <Link href="/studio">Studio</Link>
          {hydrated ? <Link href={home.href}>{home.label}</Link> : null}
        </nav>
      </div>
    </div>
  );
}
