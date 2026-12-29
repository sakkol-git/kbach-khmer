"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { StudioSession } from "../../lib/api/client";
import { canManageTeam, ROLE_NAMES, visibleViews } from "../../lib/workflow/studio";
import { badgeClass, buttonClass } from "../ui";

export function StudioNav({
  session,
  signingOut,
  onSignOut,
}: {
  readonly session: StudioSession;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
}) {
  const pathname = usePathname();
  const links = [
    { href: "/studio", label: "Overview" },
    ...visibleViews(session).map(({ id, href }) => ({
      href,
      label: {
        designer: "Design",
        reviewer: "Review",
        "cultural-reviewer": "Cultural review",
        publisher: "Publish",
      }[id],
    })),
    ...(canManageTeam(session) ? [{ href: "/studio/team", label: "Team" }] : []),
  ];
  const { member } = session;
  return (
    <div className="grid gap-2 border-b border-border-subtle pb-3">
      <nav className="flex flex-wrap items-center gap-1" aria-label="Workflow views">
        {links.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={
              pathname === href || (href !== "/studio" && pathname.startsWith(`${href}/`))
                ? "page"
                : undefined
            }
            className="rounded-md px-2 py-2 text-xs font-medium text-fg-muted no-underline hover:bg-fill hover:text-fg hover:no-underline aria-[current=page]:bg-fill aria-[current=page]:text-fg sm:px-3 sm:text-sm"
          >
            {label}
          </Link>
        ))}
      </nav>
      {member ? (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className={badgeClass("warning")}>Simulator</span>
          <strong className="wrap-anywhere">{member.displayName}</strong>
          <span className="text-xs text-fg-muted">
            Assigned access · {member.roles.map((r) => ROLE_NAMES[r]).join(", ")}
          </span>
          <button
            type="button"
            className={buttonClass("secondary", "sm", "ml-auto")}
            disabled={signingOut}
            onClick={onSignOut}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : (
        <p className="text-xs text-fg-muted">
          Local only · No sign-in. Anyone can edit, review and publish. Changes use{" "}
          <code>local-dev</code>.
        </p>
      )}
    </div>
  );
}
