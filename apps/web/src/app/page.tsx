import { getTranslations } from "next-intl/server";
import { Link } from "../components/Link";
import { CatalogList } from "../components/CatalogList";
import { ClientMessages } from "../components/ClientMessages";
import { HomeStory } from "../components/HomeStory";
import { OriginalText } from "../components/OriginalText";
import { isCulturallyReviewed, REVIEWED_KEY, shareStudyNotice } from "../lib/catalog";
import { STUDIES } from "../lib/studies";
import { homeBorder, homeCollection } from "../lib/study-entries";

export default async function HomePage() {
  const t = await getTranslations("home.people");
  const catalog = await getTranslations("catalog");
  const entry = homeBorder();
  const collection = homeCollection();
  const original = (text: string | null, missing: string) =>
    text ? <OriginalText>{text}</OriginalText> : missing;
  const people = [
    ["creator", original(entry.creator, t("notRecorded"))],
    ["source", original(entry.source, t("notRecorded"))],
    ["review", isCulturallyReviewed(entry) ? catalog(REVIEWED_KEY) : t("noReview")],
    ["terms", original(entry.reuseTerms, t("noTerms"))],
  ] as const;
  return (
    <ClientMessages also={["catalog", "home"]}>
      <HomeStory
        entry={entry}
        studyCount={STUDIES.length}
        collection={
          <CatalogList entries={collection} search="" quiet={shareStudyNotice(collection)} />
        }
      />
      <section className="border-t border-border-subtle" aria-labelledby="people-title">
        <div className="grid container-page gap-x-16 gap-y-8 py-16 lg:grid-cols-2 lg:py-24">
          <div className="grid content-start justify-items-start gap-5">
            <h2 id="people-title" className="text-title">
              {t("title")}
            </h2>
            <p className="max-w-[48ch] text-subheading text-fg-muted">{t("text")}</p>
            <Link href="/studio" className="flex min-h-control items-center">
              {t("contribute")}
            </Link>
          </div>
          <dl className="m-0 border-b border-border-subtle">
            {people.map(([term, value]) => (
              <div
                key={term}
                className="grid gap-x-6 gap-y-1 border-t border-border-subtle py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"
              >
                <dt className="text-fg-muted">{t(term)}</dt>
                <dd className="m-0">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </ClientMessages>
  );
}
