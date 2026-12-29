import type { Metadata } from "next";
import Link from "next/link";
import { StatePage } from "../components/StateMessage";
import { buttonClass } from "../components/ui";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <StatePage title="Page not found">
      <p>
        This page does not exist. If you followed a link to an asset, it may not be in the catalog.
      </p>
      <div className="flex flex-wrap gap-2">
        <Link href="/catalog" className={buttonClass("primary")}>
          Browse the catalog
        </Link>
        <Link href="/" className={buttonClass("secondary")}>
          Go home
        </Link>
      </div>
    </StatePage>
  );
}
