import Link from "next/link";
import { CatalogList } from "../components/CatalogList";
import { HomeStory } from "../components/HomeStory";
import { Label } from "../components/LanguagePreview";
import {
  CATALOG,
  findEntry,
  hasPackageExport,
  isCulturallyReviewed,
  REVIEWED_TEXT,
} from "../lib/catalog";

/** The border the homepage follows. The first reviewed border should replace it. */
const HERO_ID = "dev-curved-border";

export default function HomePage() {
  const entry = findEntry(HERO_ID);
  if (entry?.kind !== "border" || !hasPackageExport(entry)) throw new Error("Missing demo border");
  const people = [
    ["Creator", entry.creator || "Not recorded"],
    ["Source", entry.source ?? "None. Drawn for testing, not based on a source artwork."],
    [
      "Cultural review",
      isCulturallyReviewed(entry)
        ? REVIEWED_TEXT
        : "None yet. A sample is never presented as Khmer artwork.",
    ],
    ["Reuse terms", entry.reuseTerms ?? "Not decided. No reuse rights granted."],
  ] as const;
  return (
    <div>
      <HomeStory
        entry={entry}
        collection={<CatalogList entries={CATALOG.filter(({ id }) => id !== entry.id)} search="" />}
      />
      <section className="border-t border-border-subtle" aria-labelledby="people-title">
        <div className="container-page grid gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:py-24">
          <div className="grid content-start justify-items-start gap-5">
            <h2 id="people-title" className="text-title">
              <Label id="The people behind a piece" />
            </h2>
            <p className="max-w-[48ch] text-subheading text-fg-muted">
              Every piece says who drew it, where it comes from and who checked it. This is the
              record of the border on this page.
            </p>
            <Link href="/studio" className="flex min-h-control items-center">
              Contribute through the local Studio
            </Link>
          </div>
          <dl className="m-0 border-b border-border-subtle">
            {people.map(([term, value]) => (
              <div
                key={term}
                className="grid gap-x-6 gap-y-1 border-t border-border-subtle py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
              >
                <dt className="text-fg-muted">
                  <Label id={term} />
                </dt>
                <dd className="m-0">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
