import Link from "next/link";
import { badgeClass, buttonClass } from "../components/ui";

export default function NotFound() {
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
