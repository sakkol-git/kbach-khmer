import Link from "next/link";
import { CatalogList } from "../components/CatalogList";
import { HomeStory } from "../components/HomeStory";
import { Label } from "../components/LanguagePreview";
import { isCulturallyReviewed, REVIEWED_TEXT } from "../lib/catalog";
import { STUDIES } from "../lib/studies";
import { homeBorder, homeCollection } from "../lib/study-entries";

export default function HomePage() {
  const entry = homeBorder();
  const people = [
    ["Creator", entry.creator || "Not recorded"],
    ["Source", entry.source ?? "Not recorded"],
    [
      "Cultural review",
      isCulturallyReviewed(entry)
        ? REVIEWED_TEXT
        : "None yet. An AI drew this study, and no Khmer artist or specialist has checked it.",
    ],
    ["Reuse terms", entry.reuseTerms ?? "Not decided. No reuse rights granted."],
  ] as const;
  return (
    <div>
      <HomeStory
        entry={entry}
        studyCount={STUDIES.length}
        collection={<CatalogList entries={homeCollection()} search="" />}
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
