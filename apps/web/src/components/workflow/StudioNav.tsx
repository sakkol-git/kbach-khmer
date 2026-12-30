"use client";

import { useTranslations } from "next-intl";
import { Link } from "../Link";
import { usePathname } from "next/navigation";
import type { StudioSession } from "../../lib/api/client";
import { canManageTeam, onlyManagesTeam, visibleViews } from "../../lib/workflow/studio";
import { badgeClass, buttonClass, cx } from "../ui";

export function StudioNav({
  session,
  signingOut,
  onSignOut,
}: {
  readonly session: StudioSession;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
}) {
  const t = useTranslations("studio.nav");
  const roles = useTranslations("workflow.role");
  const pathname = usePathname();
  const links = [
    ...(onlyManagesTeam(session) ? [] : [{ href: "/studio", label: t("overview") }]),
    ...visibleViews(session).map(({ id, href }) => ({ href, label: t(id) })),
    ...(canManageTeam(session) ? [{ href: "/studio/team", label: t("team") }] : []),
  ];
  const { member } = session;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-b border-border-subtle pb-3">
      <nav className="flex flex-wrap items-center gap-1" aria-label={t("label")}>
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
        <div className="flex w-full items-center gap-2 text-small sm:w-auto sm:flex-wrap">
          <span className={cx(badgeClass("warning"), "shrink-0")}>
            {session.mode === "demo" ? t("demo") : t("simulator")}
          </span>
          {/* One row on a phone: the access goes under the name. */}
          <div className="grid min-w-0 flex-1 sm:contents">
            <strong className="wrap-anywhere">{member.displayName}</strong>
            <span className="text-caption text-fg-muted">
              {t("access", { roles: member.roles.map((role) => roles(role)).join(", ") })}
            </span>
          </div>
          <button
            type="button"
            className={cx(buttonClass("secondary", "compact"), "shrink-0")}
            disabled={signingOut}
            onClick={onSignOut}
          >
            {signingOut ? t("signingOut") : t("signOut")}
          </button>
        </div>
      ) : (
        <p className="text-caption text-fg-muted">
          {t.rich("local", { code: (chunks) => <code>{chunks}</code> })}
        </p>
      )}
    </div>
  );
}
