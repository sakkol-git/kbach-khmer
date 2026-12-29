"use client";

import { useLinkStatus } from "next/link";
import type { ReactNode } from "react";
import { cx } from "./ui";

/** The content of a link, which fades while the page it opens is loading. */
export function LinkPending({ children }: { readonly children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span
      className={cx("inline-flex items-center gap-2", pending && "animate-pulse opacity-55")}
      data-pending={pending || undefined}
    >
      {children}
    </span>
  );
}
