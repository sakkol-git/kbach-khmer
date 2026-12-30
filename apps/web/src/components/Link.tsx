"use client";

import NextLink, { useLinkStatus } from "next/link";
import { useState, type ComponentProps } from "react";

/** Marks the link around it while its page is loading. globals.css shows it, on the link and in the header. */
function Waiting() {
  const { pending } = useLinkStatus();
  return <span hidden data-pending={pending || undefined} />;
}

/**
 * The link for every page of this site. It loads the whole page as soon as
 * someone points at it, touches it or reaches it with the keyboard, so the page
 * is often there when the click comes. Until then it loads what Next.js would.
 */
export function Link({
  prefetch = null,
  onPointerEnter,
  onTouchStart,
  onFocus,
  children,
  ...props
}: ComponentProps<typeof NextLink>) {
  const [near, setNear] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={near ? true : prefetch}
      onPointerEnter={(event) => {
        setNear(true);
        onPointerEnter?.(event);
      }}
      onTouchStart={(event) => {
        setNear(true);
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        setNear(true);
        onFocus?.(event);
      }}
    >
      {children}
      <Waiting />
    </NextLink>
  );
}
