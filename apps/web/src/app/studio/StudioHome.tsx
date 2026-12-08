"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CARD, LEAD, NOTICE, buttonClass, cx } from "../../components/ui";
import { RefreshControl, ServiceError } from "../../components/workflow/parts";
import { applicationsApi } from "../../lib/api/client";
import { listPublicAssets } from "../../lib/api/public";
import { WORKFLOW_VIEWS, type WorkflowRole } from "../../lib/workflow/model";
import { LEGACY_DEMO_KEY, legacyDemoRecordCount } from "../../lib/workflow/recovery";
import { useResource } from "../../lib/workflow/useApi";

const ACTION: Record<WorkflowRole, string> = {
  designer: "Open the designer view",
  reviewer: "Open the review queue",
  publisher: "Open the publish queue",
};

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

const noSubscription = () => () => undefined;

export function StudioHome() {
  // Totals only: each list is asked for one row.
  const counts = useResource("counts", async (signal) => {
    const [all, review, publish, published] = await Promise.all([
      applicationsApi.list({ page: 0, size: 1 }, signal),
      applicationsApi.reviewQueue({ page: 0, size: 1 }, signal),
      applicationsApi.publishQueue({ page: 0, size: 1 }, signal),
      listPublicAssets({ page: 0, size: 1 }, signal),
    ]);
    return {
      designer: plural(all.totalItems, "submission", "submissions"),
      reviewer: `${review.totalItems} awaiting review`,
      publisher: `${publish.totalItems} ready to publish · ${plural(published.totalItems, "asset", "assets")} published`,
    } satisfies Record<WorkflowRole, string>;
  });
  const legacy = useSyncExternalStore(noSubscription, legacyDemoRecordCount, () => 0);

  return (
    <div className="grid gap-8">
      <header className="max-w-2xl grid gap-3">
        <h1>Asset workflow studio</h1>
        <p className={LEAD}>
          A designer imports an SVG icon or border and submits it, a reviewer approves it or asks
          for changes, and a publisher makes approved revisions public in the catalog.
        </p>
        <div className={NOTICE} role="note">
          <strong>Development setup without sign-in</strong>
          <span>
            Records are stored by the KhmerCanvas API. The designer, reviewer and publisher views
            are steps of the workflow, not logins: anyone who can reach this setup can perform every
            operation, and the API records each change as <code>local-dev</code>. Approval is a
            visual and technical check; nothing here is culturally reviewed Khmer artwork.
          </span>
        </div>
      </header>

      {counts.status === "error" ? (
        <ServiceError error={counts.error} onRetry={counts.refresh} what="the workflow totals" />
      ) : counts.status === "ready" ? (
        <RefreshControl
          refreshing={counts.refreshing}
          refreshError={counts.refreshError}
          onRefresh={counts.refresh}
        />
      ) : null}

      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 p-0">
        {WORKFLOW_VIEWS.map((view) => (
          <li key={view.id} className={cx(CARD, "grid content-start gap-3 p-5")}>
            <h2 className="text-lg">{view.label} view</h2>
            <p className="text-sm text-fg-muted">{view.description}</p>
            <p className="text-sm" aria-live="polite">
              {counts.status === "ready"
                ? counts.data[view.id]
                : counts.status === "loading"
                  ? "Loading…"
                  : "Unavailable"}
            </p>
            <Link href={view.href} className={buttonClass("primary", "md", "w-fit")}>
              {ACTION[view.id]}
            </Link>
          </li>
        ))}
      </ul>

      {legacy > 0 ? (
        <section className="max-w-2xl grid gap-2 text-sm" aria-labelledby="legacy-title">
          <h2 id="legacy-title" className="text-lg">
            Records from the earlier local simulation
          </h2>
          <p className="text-fg-muted">
            This browser still holds {plural(legacy, "record", "records")} from the earlier
            browser-only simulation (storage key <code>{LEGACY_DEMO_KEY}</code>). They are kept
            unchanged, are not shown in the studio and are never sent to the API. To use one, import
            its artwork again as a new submission.
          </p>
        </section>
      ) : null}
    </div>
  );
}
