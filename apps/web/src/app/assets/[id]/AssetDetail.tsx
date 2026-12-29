import { useLocale, useTranslations } from "next-intl";
import { ClaimText } from "../../../components/ClaimText";
import { OriginalText } from "../../../components/OriginalText";
import { cx } from "../../../components/ui";
import { formatUtc } from "../../../i18n/format";
import Link from "next/link";
import type { ReactNode } from "react";
import { BORDER_SCHEMA_VERSION, ICON_SCHEMA_VERSION } from "kbach-khmer";
import {
  displayName,
  hasPackageExport,
  isCulturallyReviewed,
  isPackageStudy,
  REVIEWED_KEY,
  type CatalogEntry,
} from "../../../lib/catalog";
import { studyFromSource } from "../../../lib/studies";
import { LIBRARY_VERSION } from "../../../lib/version";

/*
 * The server-rendered parts of the public asset page, for package fixtures
 * and for assets published through the submission workflow (from the API's
 * public endpoint; never from studio records). The editors place them around
 * the artwork, controls and code.
 */

/** Server-rendered parts an editor lays out. */
export interface AssetSlots {
  readonly breadcrumb: ReactNode;
  readonly title: ReactNode;
  readonly credits: ReactNode;
  readonly record: ReactNode;
}

/** An asset's own words, or what to say when there are none. */
const original = (text: string | null | undefined, missing: string) =>
  text ? <OriginalText>{text}</OriginalText> : missing;

export function AssetBreadcrumb({
  entry,
  catalogHref,
}: {
  readonly entry: CatalogEntry;
  readonly catalogHref: string;
}) {
  const t = useTranslations("asset");
  const { name, lang } = displayName(entry, useLocale());
  return (
    <nav aria-label={t("breadcrumb")}>
      <ol className="m-0 flex list-none flex-wrap gap-x-2 p-0 text-small text-fg-muted [&_li+li]:before:mr-2 [&_li+li]:before:content-['/']">
        <li>
          {/* The package's samples are listed in the docs, not in the catalog. */}
          <Link
            href={entry.isDevelopmentFixture ? "/docs/reference#fixtures" : catalogHref}
            className="text-fg-muted no-underline hover:text-fg hover:underline"
          >
            {entry.isDevelopmentFixture ? t("samples") : t("catalog")}
          </Link>
        </li>
        <li aria-current="page" lang={lang}>
          {name}
        </li>
      </ol>
    </nav>
  );
}

export function AssetTitle({ entry }: { readonly entry: CatalogEntry }) {
  const t = useTranslations("asset.heading");
  const catalog = useTranslations("catalog");
  const { name, lang } = displayName(entry, useLocale());
  const other = lang === "km" ? entry.nameEn : entry.nameKm;
  return (
    <header className="grid gap-1">
      <h1 lang={lang} className={cx("text-heading", lang === "km" && "khmer-title")}>
        {name}
      </h1>
      {other && (
        <p
          lang={lang === "km" ? "en" : "km"}
          className={cx("text-heading", lang === "en" && "khmer-title")}
        >
          {other}
        </p>
      )}
      <p className="mt-2 text-small text-fg-muted">
        {entry.isDevelopmentFixture
          ? t(`${entry.kind}.sample`)
          : entry.publication
            ? t(`${entry.kind}.published`, { revision: entry.publication.revision })
            : t(`${entry.kind}.study`)}
      </p>
      <p className="text-small text-fg-muted">
        {isCulturallyReviewed(entry) ? catalog(REVIEWED_KEY) : catalog("review.none")}
      </p>
    </header>
  );
}

/** The recorded cultural decision. Visitors see its date, never a name. */
function Review({ entry }: { readonly entry: CatalogEntry }) {
  const t = useTranslations("asset.record");
  const review = useTranslations("catalog")(REVIEWED_KEY);
  if (!isCulturallyReviewed(entry)) return t("noReview");
  const date = entry.publication?.culturallyReviewedOn;
  return date ? t("reviewedOn", { review, date }) : review;
}

function Row({ term, children }: { readonly term: ReactNode; readonly children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-t border-border-subtle py-3">
      <dt className="text-fg-muted">{term}</dt>
      <dd className="m-0 min-w-0">{children}</dd>
    </div>
  );
}

/** Who made it, where it comes from and who checked it, beside the artwork. */
export function AssetCredits({ entry }: { readonly entry: CatalogEntry }) {
  const t = useTranslations("asset.record");
  return (
    <section className="grid gap-1 text-small" aria-labelledby="credits-title">
      <h2 id="credits-title" className="text-body">
        {t("credits")}
      </h2>
      <dl className="m-0">
        <Row term={t("creator")}>{original(entry.creator, t("notRecorded"))}</Row>
        <Row term={t("source")}>{original(entry.source, t("none"))}</Row>
        <Row term={t("review")}>
          <Review entry={entry} />
        </Row>
        <Row term={t("terms")}>{original(entry.reuseTerms, t("noTerms"))}</Row>
      </dl>
      <a href="#credits" className="flex min-h-control w-fit items-center">
        {t("full")}
      </a>
    </section>
  );
}

const code = (chunks: ReactNode) => <code>{chunks}</code>;

/** Whether the npm package has this piece, and which revision. */
function PackageVersion({ entry }: { readonly entry: CatalogEntry }) {
  const t = useTranslations("asset.record");
  const study = studyFromSource(entry.publication?.sourceSha256);
  const studyLink = (id: string) =>
    function StudyLink(chunks: ReactNode) {
      return <Link href={`/docs/studies/${id}`}>{chunks}</Link>;
    };
  if (hasPackageExport(entry)) {
    const version = LIBRARY_VERSION;
    return isPackageStudy(entry)
      ? t.rich("inPackageStudy", { version, code, link: studyLink(entry.id) })
      : t.rich("inPackage", { version, code });
  }
  if (entry.release) {
    const { revision, since } = entry.release;
    return t("olderInPackage", { revision, version: since });
  }
  return study
    ? t.rich("asStudy", { path: study.importPath, code, link: studyLink(study.id) })
    : t("notInPackage");
}

export function AssetRecord({ entry }: { readonly entry: CatalogEntry }) {
  const t = useTranslations("asset.record");
  const locale = useLocale();
  const { asset, publication } = entry;
  const range = asset.kind === "icon" ? asset.size : asset.motifSize;
  const unit = asset.kind === "icon" ? { width: asset.grid, height: asset.grid } : asset.repeatUnit;
  const date = (iso: string | null) => (iso ? formatUtc(iso, locale) : t("dateUnknown"));
  return (
    <section
      id="credits"
      className="grid min-w-0 content-start gap-4 text-small"
      aria-labelledby="record-title"
    >
      <h2 id="record-title">{t("about")}</h2>
      <p className="text-body">
        <OriginalText>{entry.summary}</OriginalText>
      </p>
      <dl className="m-0">
        <Row term={t("nameKm")}>
          {entry.nameKm ? <span lang="km">{entry.nameKm}</span> : t("noNameKm")}
        </Row>
        <Row term={t("creator")}>{original(entry.creator, t("notRecorded"))}</Row>
        <Row term={t("source")}>{original(entry.source, t("noSource"))}</Row>
        <Row term={t("terms")}>{original(entry.reuseTerms, t("noTermsPage"))}</Row>
        <Row term={t("review")}>
          <Review entry={entry} />
        </Row>
        {entry.culturalClaims.length > 0 ? (
          <Row term={t("context")}>
            <ul className="m-0 grid list-none gap-4 p-0">
              {entry.culturalClaims.map((claim, index) => (
                <li key={index}>
                  <ClaimText claim={claim} />
                </li>
              ))}
            </ul>
          </Row>
        ) : null}
        {publication ? (
          <Row term={t("workflow")}>
            {t("workflowText", {
              revision: publication.revision,
              approved: date(publication.approvedAt),
              published: date(publication.publishedAt),
            })}
          </Row>
        ) : null}
        <Row term={t("package")}>
          <PackageVersion entry={entry} />
        </Row>
      </dl>
      <details className="border-t border-border-subtle">
        <summary className="flex min-h-control cursor-pointer items-center font-medium">
          {t("technical")}
        </summary>
        <dl className="m-0">
          <Row term={t("nameEn")}>
            <span lang="en">{entry.nameEn}</span>
          </Row>
          {entry.kind === "icon" ? (
            <Row term={t("use")}>
              {entry.isDevelopmentFixture
                ? original(entry.intendedUse, t("none"))
                : entry.asset.purpose === "functional"
                  ? t("useFunctional")
                  : t("useDecorative")}
            </Row>
          ) : null}
          {entry.culturalClaims.length === 0 ? (
            <Row term={t("context")}>{t("noContext")}</Row>
          ) : null}
          <Row term={t("provenance")}>{original(asset.provenance.note, t("none"))}</Row>
          {publication ? (
            <>
              <Row term={t("reviewScope")}>{original(publication.reviewScope, t("none"))}</Row>
              <Row term={t("publication")}>
                <code>{publication.record}</code>
              </Row>
              <Row term={t("sourceFile")}>
                {t.rich("sourceFileText", {
                  converter: publication.converter,
                  hash: () => <code className="break-all">{publication.sourceSha256}</code>,
                  code,
                })}
              </Row>
            </>
          ) : null}
          <Row term={t("id")}>
            <code>{asset.id}</code>
          </Row>
          <Row term={t("revision")}>
            <code>{asset.revision}</code>
          </Row>
          <Row term={t("schema")}>
            {t.rich("schemaText", {
              version: asset.kind === "icon" ? ICON_SCHEMA_VERSION : BORDER_SCHEMA_VERSION,
              kind: asset.kind,
              code,
            })}
          </Row>
          <Row term={asset.kind === "icon" ? t("grid") : t("repeatUnit")}>
            {t("units", { ...unit, shapes: asset.shapes.length })}
          </Row>
          <Row term={asset.kind === "icon" ? t("size") : t("motifSize")}>
            {t("sizeText", { min: range.min, max: range.max, start: range.default })}
          </Row>
          <Row term={t("color")}>
            <code>{asset.color.default}</code>
          </Row>
          <Row term={t("import")}>
            {entry.importPath ? <code>{entry.importPath}</code> : t("noImport")}
          </Row>
        </dl>
      </details>
    </section>
  );
}
