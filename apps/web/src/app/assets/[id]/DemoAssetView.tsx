"use client";

import Link from "next/link";
import { Suspense, useEffect } from "react";
import { badgeClass, buttonClass } from "../../../components/ui";
import { findPublicDemoEntry } from "../../../lib/workflow/public";
import { useHydrated, useWorkflowState } from "../../../lib/workflow/store";
import { AssetDetail } from "./AssetDetail";
import { IconPlayground } from "./IconPlayground";
import { IconPlaygroundFromParams } from "./IconPlaygroundFromParams";

/**
 * Public page for a published demonstration icon. Only the published
 * revision is shown; a draft, submitted, changes-requested or approved
 * revision gets exactly the same "not found" page as an unknown ID, so the
 * URL reveals nothing about unpublished work.
 */
export function DemoAssetView({ id }: { readonly id: string }) {
  const hydrated = useHydrated();
  const state = useWorkflowState();
  const entry = hydrated ? findPublicDemoEntry(state, id) : undefined;
  const title = entry ? entry.nameEn : hydrated ? "Page not found" : null;

  // The server cannot see browser-stored records, so set the title here.
  useEffect(() => {
    if (title) document.title = `${title} · KhmerCanvas`;
  }, [title]);

  if (!hydrated) {
    return (
      <div className="container-page pt-12 pb-20 text-fg-muted" aria-busy="true">
        Loading…
      </div>
    );
  }
  if (!entry) {
    return (
      <div className="container-page pt-12 pb-20">
        <div className="grid max-w-md gap-3">
          <span className={`${badgeClass()} w-fit`}>404</span>
          <h1>Page not found</h1>
          <p className="text-lg text-fg-muted">
            This page does not exist. If you followed a link to an asset, it may not be in the
            catalog.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/catalog" className={buttonClass("primary")}>
              Browse the catalog
            </Link>
            <Link href="/" className={buttonClass("secondary")}>
              Go home
            </Link>
          </div>
        </div>
      </div>
    );
  }
  return (
    <AssetDetail
      key={entry.asset.revision}
      entry={entry}
      playground={
        <Suspense fallback={<IconPlayground entry={entry} />}>
          <IconPlaygroundFromParams entry={entry} />
        </Suspense>
      }
    />
  );
}
