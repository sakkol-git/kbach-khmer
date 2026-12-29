import { ClaimText } from "../../../components/ClaimText";
import { Label } from "../../../components/LanguagePreview";
import Link from "next/link";
import type { ReactNode } from "react";
import { BORDER_SCHEMA_VERSION, ICON_SCHEMA_VERSION } from "kbach-khmer";
import {
  CATEGORY_SINGULAR,
  PURPOSE_LABEL,
  hasPackageExport,
  isCulturallyReviewed,
  isPackageStudy,
  REVIEWED_TEXT,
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

function formatDate(iso: string | null): string {
  if (!iso) return "not recorded";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) +
        " UTC";
}

export function AssetBreadcrumb({
  entry,
  catalogHref,
}: {
  readonly entry: CatalogEntry;
  readonly catalogHref: string;
}) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="m-0 flex list-none flex-wrap gap-x-2 p-0 text-small text-fg-muted [&_li+li]:before:mr-2 [&_li+li]:before:content-['/']">
        <li>
          {/* The package's samples are listed in the docs, not in the catalog. */}
          <Link
            href={entry.isDevelopmentFixture ? "/docs/reference#fixtures" : catalogHref}
            className="text-fg-muted no-underline hover:text-fg hover:underline"
          >
            {entry.isDevelopmentFixture ? "Samples" : <Label id="Catalog" />}
          </Link>
        </li>
        <li aria-current="page">{entry.nameEn}</li>
      </ol>
    </nav>
  );
}

export function AssetTitle({ entry }: { readonly entry: CatalogEntry }) {
  const kind = CATEGORY_SINGULAR[entry.category];
  return (
    <header className="grid gap-1">
      <h1 className="text-heading">{entry.nameEn}</h1>
      {entry.nameKm && (
        <p lang="km" className="khmer-title text-heading">
          {entry.nameKm}
        </p>
      )}
      <p className="mt-2 text-small text-fg-muted">
        {entry.isDevelopmentFixture
          ? `${kind}, geometric sample`
          : entry.publication
            ? `${kind}, published revision ${entry.publication.revision}`
            : `${kind}, AI-drawn study from the package`}
      </p>
      <p className="text-small text-fg-muted">
        {isCulturallyReviewed(entry) ? REVIEWED_TEXT : <Label id="No cultural review" />}
      </p>
    </header>
  );
}

/** The recorded cultural decision. Visitors see its date, never a name. */
function reviewText(entry: CatalogEntry): string {
  if (!isCulturallyReviewed(entry)) return "None recorded";
  const date = entry.publication?.culturallyReviewedOn;
  return date ? `${REVIEWED_TEXT} (${date})` : REVIEWED_TEXT;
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
  return (
    <section className="grid gap-1 text-small" aria-labelledby="credits-title">
      <h2 id="credits-title" className="text-body">
        <Label id="Credits" />
      </h2>
      <dl className="m-0">
        <Row term={<Label id="Creator" />}>{entry.creator || "Not recorded"}</Row>
        <Row term={<Label id="Source" />}>
          <span className="whitespace-pre-wrap">{entry.source ?? "None"}</span>
        </Row>
        <Row term={<Label id="Cultural review" />}>{reviewText(entry)}</Row>
        <Row term={<Label id="Reuse terms" />}>
          <span className="whitespace-pre-wrap">
            {entry.reuseTerms ?? "Not decided. No reuse rights granted."}
          </span>
        </Row>
      </dl>
      <a href="#credits" className="flex min-h-control w-fit items-center">
        Full record
      </a>
    </section>
  );
}

export function AssetRecord({ entry }: { readonly entry: CatalogEntry }) {
  const { asset, publication } = entry;
  const study = studyFromSource(publication?.sourceSha256);
  return (
    <section
      id="credits"
      className="grid min-w-0 content-start gap-4 text-small"
      aria-labelledby="record-title"
    >
      <h2 id="record-title">
        <Label id="About this asset" />
      </h2>
      <p className="text-body">{entry.summary}</p>
      <dl className="m-0">
        <Row term="Khmer name">
          {entry.nameKm ? (
            <span lang="km">{entry.nameKm}</span>
          ) : (
            "Not assigned. No reviewed name exists."
          )}
        </Row>
        <Row term="Creator">{entry.creator || "Not recorded"}</Row>
        <Row term="Source">
          <span className="whitespace-pre-wrap">
            {entry.source ?? "None. Drawn for testing; not based on a source artwork."}
          </span>
        </Row>
        <Row term={<Label id="Reuse terms" />}>
          <span className="whitespace-pre-wrap">
            {entry.reuseTerms ?? "Not decided. Nothing on this page grants reuse rights."}
          </span>
        </Row>
        <Row term={<Label id="Cultural review" />}>{reviewText(entry)}</Row>
        {entry.culturalClaims.length > 0 ? (
          <Row term="Cultural context">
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
          <Row term="Workflow">
            Revision {publication.revision} passed visual and technical review on{" "}
            {formatDate(publication.approvedAt)} and was published on{" "}
            {formatDate(publication.publishedAt)}.
          </Row>
        ) : null}
        <Row term="Package version">
          {hasPackageExport(entry) ? (
            <>
              <code>kbach-khmer {LIBRARY_VERSION}</code>, on npm
              {isPackageStudy(entry) ? (
                <>
                  , as an <Link href={`/docs/studies/${entry.id}`}>unreviewed study</Link>
                </>
              ) : null}
            </>
          ) : entry.release ? (
            <>
              This revision is not in the package yet. The package contains revision{" "}
              {entry.release.revision}, since version {entry.release.since}.
            </>
          ) : study ? (
            <>
              Included as an <Link href={`/docs/studies/${study.id}`}>unreviewed study</Link>:{" "}
              <code>{study.importPath}</code>
            </>
          ) : (
            "Not included in a package release"
          )}
        </Row>
      </dl>
      <details className="border-t border-border-subtle">
        <summary className="flex min-h-control cursor-pointer items-center font-medium">
          Technical details and provenance
        </summary>
        <dl className="m-0">
          <Row term="English name">{entry.nameEn}</Row>
          {entry.kind === "icon" ? (
            <Row term="Intended use">
              {PURPOSE_LABEL[entry.asset.purpose]}. {entry.intendedUse}
            </Row>
          ) : null}
          {entry.culturalClaims.length === 0 ? (
            <Row term="Cultural context">
              None. A statement appears here only after a cultural reviewer accepts it, with its
              source.
            </Row>
          ) : null}
          <Row term="Provenance">{asset.provenance.note}</Row>
          {publication ? (
            <>
              <Row term="Review scope">{publication.reviewScope}</Row>
              <Row term="Publication record">
                <code>{publication.record}</code>
              </Row>
              <Row term="Source file">
                SHA-256 <code className="break-all">{publication.sourceSha256}</code>, converted by{" "}
                <code>{publication.converter}</code>
              </Row>
            </>
          ) : null}
          <Row term="Asset ID">
            <code>{asset.id}</code>
          </Row>
          <Row term="Revision">
            <code>{asset.revision}</code>
          </Row>
          <Row term="Schema">
            Version {asset.kind === "icon" ? ICON_SCHEMA_VERSION : BORDER_SCHEMA_VERSION},{" "}
            <code>{asset.kind}</code>
          </Row>
          {asset.kind === "icon" ? (
            <>
              <Row term="Grid">
                {asset.grid} × {asset.grid} units, {asset.shapes.length} shapes
              </Row>
              <Row term="Size">
                {asset.size.min}–{asset.size.max}px (default {asset.size.default}px)
              </Row>
            </>
          ) : (
            <>
              <Row term="Repeat unit">
                {asset.repeatUnit.width} × {asset.repeatUnit.height} units, {asset.shapes.length}{" "}
                shapes
              </Row>
              <Row term="Motif size">
                {asset.motifSize.min}–{asset.motifSize.max}px (default {asset.motifSize.default}
                px)
              </Row>
            </>
          )}
          <Row term="Default color">
            <code>{asset.color.default}</code>
          </Row>
          <Row term="Import">
            {entry.importPath ? (
              <code>{entry.importPath}</code>
            ) : (
              "No package export for this revision. Download the SVG or PNG instead."
            )}
          </Row>
        </dl>
      </details>
    </section>
  );
}
