"use client";

import Link from "next/link";
import { useEffect } from "react";
import { StatePage } from "../components/StateMessage";
import { buttonClass } from "../components/ui";

export default function ErrorPage({
  error,
  retry,
}: {
  readonly error: unknown;
  readonly retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <StatePage title="This page did not load">
      <p role="alert">Something went wrong while showing it. Trying again often fixes this.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={buttonClass("primary")} onClick={retry}>
          Try again
        </button>
        <Link href="/catalog" className={buttonClass("secondary")}>
          Browse the catalog
        </Link>
      </div>
    </StatePage>
  );
}
