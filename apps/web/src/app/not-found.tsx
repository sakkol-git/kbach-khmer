import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container page">
      <div className="page-header">
        <span className="badge">404</span>
        <h1>Page not found</h1>
        <p className="lead">
          This page does not exist. If you followed a link to an asset, it may not be in the
          catalog.
        </p>
        <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Link href="/catalog" className="button button--primary">
            Browse the catalog
          </Link>
          <Link href="/" className="button button--secondary">
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
