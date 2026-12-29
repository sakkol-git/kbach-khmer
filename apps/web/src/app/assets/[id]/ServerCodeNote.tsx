import Link from "next/link";

/** How the code of a published piece works, for pieces the package does not contain. */
export function ServerCodeNote() {
  return (
    <p className="text-small text-fg-muted">
      The JavaScript loads this piece from the catalog server and draws it with{" "}
      <Link href="/docs#install">kbach-khmer from npm</Link>. Run it on your server or when you
      build your site: the catalog server refuses requests from pages on other websites.
    </p>
  );
}
