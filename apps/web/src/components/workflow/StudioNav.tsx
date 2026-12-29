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
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border-subtle pb-3">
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
            className="touch-area flex min-h-control-compact items-center rounded-control px-3 text-small font-medium text-fg-muted no-underline transition-colors duration-(--duration-press) hover:text-fg hover:no-underline aria-[current=page]:bg-fill-active aria-[current=page]:text-fg"
          >
            {label}
          </Link>
        ))}
      </nav>
      {member ? (
        <div className="flex flex-wrap items-center gap-2 text-small">
          <span className={badgeClass("warning")}>
            {session.mode === "demo" ? "Demo" : "Simulator"}
          </span>
          <strong className="wrap-anywhere">{member.displayName}</strong>
          <span className="text-caption text-fg-muted">
            Assigned access · {member.roles.map((r) => ROLE_NAMES[r]).join(", ")}
          </span>
          <button
            type="button"
            className={buttonClass("secondary", "compact")}
            disabled={signingOut}
            onClick={onSignOut}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      ) : (
        <p className="text-caption text-fg-muted">
          Local only · No sign-in. Anyone can edit, review and publish. Changes use{" "}
          <code>local-dev</code>.
        </p>
      )}
    </div>
  );
}
