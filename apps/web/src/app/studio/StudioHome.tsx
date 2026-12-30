"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../components/Link";
import { useSyncExternalStore } from "react";
import { LEAD, buttonClass } from "../../components/ui";
import {
  EmptyState,
  LoadingState,
  RefreshControl,
  ServiceError,
  WorkRow,
} from "../../components/workflow/parts";
import { useTime } from "../../components/workflow/text";
import { useStudio } from "../../components/workflow/StudioGate";
import { applicationsApi } from "../../lib/api/client";
import type { ApplicationSummary, Page, WorkflowRole } from "../../lib/workflow/model";
import { LEGACY_DEMO_KEY, legacyDemoRecordCount } from "../../lib/workflow/recovery";
import { canManageTeam, visibleViews } from "../../lib/workflow/studio";
import { useResource } from "../../lib/workflow/useApi";

/** Rows shown per group. The rest are one click away. */
const SHOWN = 5;

interface Group {
  /** Its title and action are `studio.home.group.<id>.*`. */
  readonly id: "changes" | "review" | "cultural-review" | "publish" | "drafts";
  readonly role: WorkflowRole;
  readonly allHref: string;
  readonly load: (signal: AbortSignal) => Promise<Page<ApplicationSummary>>;
  readonly href: (row: ApplicationSummary) => string;
  /** When it last moved: a message `workflow.time.*` and the moment for it. */
  readonly moved: readonly [
    "updated" | "submitted" | "approved" | "culturallyApproved",
    "updatedAt" | "submittedAt" | "decidedAt" | "culturallyApprovedAt",
  ];
}

const FIRST = { page: 0, size: SHOWN };
const designerHref = (row: ApplicationSummary) => `/studio/designer/${row.id}`;

/** What waits for someone, most pressing first: other people wait for the earlier groups. */
const GROUPS: readonly Group[] = [
  {
    id: "changes",
    role: "designer",

    allHref: "/studio/designer",
    load: (signal) => applicationsApi.list({ ...FIRST, status: "changes-requested" }, signal),
    href: designerHref,
    moved: ["updated", "updatedAt"],
  },
  {
    id: "review",
    role: "reviewer",

    allHref: "/studio/review",
    load: (signal) => applicationsApi.reviewQueue(FIRST, signal),
    href: (row) => `/studio/review/${row.id}/${row.revision}`,
    moved: ["submitted", "submittedAt"],
  },
  {
    id: "cultural-review",
    role: "cultural-reviewer",

    allHref: "/studio/cultural-review",
    load: (signal) => applicationsApi.culturalQueue(FIRST, signal),
    href: (row) => `/studio/cultural-review/${row.id}`,
    moved: ["approved", "decidedAt"],
  },
  {
    id: "publish",
    role: "publisher",

    allHref: "/studio/publish",
    load: (signal) => applicationsApi.publishQueue(FIRST, signal),
    href: (row) => `/studio/publish/${row.id}`,
    moved: ["culturallyApproved", "culturallyApprovedAt"],
  },
  {
    id: "drafts",
    role: "designer",

    allHref: "/studio/designer",
    load: (signal) => applicationsApi.list({ ...FIRST, status: "draft" }, signal),
    href: designerHref,
    moved: ["updated", "updatedAt"],
  },
];

const noSubscription = () => () => undefined;

/** Opens on the work that needs this person, not on a menu. */
export function StudioHome() {
  const t = useTranslations("studio");
  const moments = useTranslations("workflow.time");
  const time = useTime();
  const session = useStudio();
  const roles = visibleViews(session).map(({ id }) => id);
  const groups = GROUPS.filter(({ role }) => roles.includes(role));
  const work = useResource("work", (signal) =>
    Promise.all(groups.map(async (group) => ({ group, page: await group.load(signal) }))),
  );
  const legacy = useSyncExternalStore(noSubscription, legacyDemoRecordCount, () => 0);
  const waiting =
    work.status === "ready" ? work.data.filter(({ page }) => page.totalItems > 0) : [];

  return (
    <div className="grid gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-heading">{groups.length > 0 ? t("home.title") : t("name")}</h1>
          {groups.length === 0 ? (
            <p className={LEAD}>{canManageTeam(session) ? t("home.admin") : t("home.noRole")}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {work.status === "ready" && groups.length > 0 ? (
            <RefreshControl
              refreshing={work.refreshing}
              refreshError={work.refreshError}
              onRefresh={work.refresh}
            />
          ) : null}
          {roles.includes("designer") ? (
            <Link href="/studio/designer/new" className={buttonClass("primary")}>
              {t("upload")}
            </Link>
          ) : null}
          {groups.length === 0 && canManageTeam(session) ? (
            <Link href="/studio/team" className={buttonClass("primary")}>
              {t("home.team")}
            </Link>
          ) : null}
        </div>
      </header>

      {groups.length === 0 ? null : work.status === "loading" ? (
        <LoadingState of="work" />
      ) : work.status === "error" ? (
        <ServiceError error={work.error} onRetry={work.refresh} of="work" />
      ) : waiting.length === 0 ? (
        <EmptyState title={t("home.emptyTitle")}>
          <p>{t("home.emptyText")}</p>
          <Link href="/catalog" className={buttonClass("secondary")}>
            {t("browse")}
          </Link>
        </EmptyState>
      ) : (
        waiting.map(({ group, page }) => (
          <section key={group.id} className="grid gap-3" aria-labelledby={`work-${group.id}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 id={`work-${group.id}`} className="text-subheading">
                {t(`home.group.${group.id}.title`)}{" "}
                <span className="font-normal text-fg-muted">{page.totalItems}</span>
              </h2>
              {page.totalItems > SHOWN ? (
                <Link href={group.allHref} className="text-small">
                  {t("home.all")}
                </Link>
              ) : null}
            </div>
            <ul className="m-0 grid list-none gap-3 p-0">
              {page.items.map((row) => (
                <WorkRow
                  key={row.id}
                  heading="h3"
                  row={row}
                  href={group.href(row)}
                  action={t(`home.group.${group.id}.action`)}
                  note={<span>{moments(group.moved[0], { time: time(row[group.moved[1]]) })}</span>}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {session.mode === "local" && legacy > 0 ? (
        <section className="grid max-w-md gap-2 text-small" aria-labelledby="legacy-title">
          <h2 id="legacy-title" className="text-subheading">
            {t("home.legacy.title")}
          </h2>
          <p className="text-fg-muted">
            {t.rich("home.legacy.text", {
              count: legacy,
              key: LEGACY_DEMO_KEY,
              code: (chunks) => <code>{chunks}</code>,
            })}
          </p>
        </section>
      ) : null}
    </div>
  );
}
