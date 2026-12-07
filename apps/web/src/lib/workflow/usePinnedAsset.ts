"use client";

import { useState } from "react";
import { findAsset, type WorkflowAsset } from "./model";
import { readState, useHydrated, useWorkflowState } from "./store";

/**
 * The asset as this screen first saw it, plus the live record. The screen
 * keeps showing (and acting on) the pinned copy, so a reviewer never approves
 * something different from what they read. When the live record moves on,
 * `stale` is true and `refresh()` switches to it.
 */
export function usePinnedAsset(id: string): {
  readonly ready: boolean;
  readonly asset: WorkflowAsset | undefined;
  readonly stale: boolean;
  readonly refresh: () => void;
} {
  const hydrated = useHydrated();
  const live = findAsset(useWorkflowState(), id);
  const [pinned, setPinned] = useState<WorkflowAsset | undefined>(undefined);

  // Pin the first copy seen after hydration (render-time state update).
  if (hydrated && pinned === undefined && live !== undefined) setPinned(live);

  return {
    ready: hydrated,
    asset: pinned ?? live,
    stale: pinned !== undefined && live !== undefined && live.version !== pinned.version,
    refresh: () => setPinned(findAsset(readState(), id)),
  };
}
