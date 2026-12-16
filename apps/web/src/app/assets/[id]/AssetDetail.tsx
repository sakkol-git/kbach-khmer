import Link from "next/link";
import type { ReactNode } from "react";
import { BORDER_SCHEMA_VERSION, ICON_SCHEMA_VERSION } from "kbach-khmer";
import { StatusBadge } from "../../../components/StatusBadge";
import { CARD, badgeClass, cx } from "../../../components/ui";
import { PURPOSE_LABEL, type CatalogEntry } from "../../../lib/catalog";

function formatDate(iso: string | null): string {
  if (!iso) return "not recorded";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }) +
        " UTC";
}

const INFO_CARD = cx(CARD, "grid content-start gap-4 p-6");
// Term/definition grid; stacks on narrow screens.
const DL =
  "m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(7rem,auto)_1fr] sm:gap-y-3 [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:mb-2 sm:[&_dd]:mb-0 [&_dd]:min-w-0";

/**
 * Public asset page body, for package fixtures and for assets published
 * through the submission workflow (from the API's public endpoint; never
 * from studio records). `playground` is the customize-and-export area.
 */
export function AssetDetail({
  entry,
  playground,
  catalogHref,
}: {
  readonly entry: CatalogEntry;
  readonly catalogHref: string;
  readonly playground: ReactNode;
}) {
  const { asset } = entry;
  const provenanceNote = asset.provenance.note;

  return (
    <div className="container-page pt-5 pb-20 sm:pt-10">
      <nav aria-label="Breadcrumb">
        <ol className="m-0 mb-3 flex list-none flex-wrap gap-2 p-0 text-sm text-fg-muted [&_li+li]:before:mr-2 [&_li+li]:before:content-['/']">
          <li>
            <Link href={catalogHref}>Catalog</Link>
          </li>
          <li aria-current="page">{entry.nameEn}</li>
        </ol>
      </nav>

      <header className="mb-5 grid gap-2 sm:mb-8">
        <h1>{entry.nameEn}</h1>
        {entry.nameKm ? (
          <p className="text-lg" lang="km">
            {entry.nameKm}
          </p>
        ) : null}
        {entry.isDevelopmentFixture ? (
          // The one fixture notice on this page; the details below say the same in context.
          <p role="note" className="max-w-md text-sm text-fg-muted">
            <span className={cx(badgeClass("warning"), "mr-2 align-[0.1em]")}>
              Development fixture
            </span>
            {entry.kind === "icon"
              ? "A geometric test icon for checking the renderer, not Khmer artwork. Do not present it as a Khmer symbol."
              : "A geometric test pattern for checking layouts, not Khmer artwork. Do not present it as Khmer ornament."}
          </p>
        ) : entry.publication ? (
          <p role="note" className="max-w-xl text-sm text-fg-muted">
            <span className={cx(badgeClass("warning"), "mr-2 align-[0.1em]")}>
              Published {entry.publication.revision} · not culturally reviewed
            </span>
            Imported artwork published through the submission workflow on{" "}
            {formatDate(entry.publication.publishedAt)}. Its workflow approval was a visual and
            technical check, not a cultural review; do not present it as authentic Khmer artwork.
          </p>
        ) : (
          <StatusBadge status={asset.review.status} />
        )}
      </header>

      {playground}

      <section className="mt-16 grid gap-6" aria-labelledby="about-title">
        <h2 id="about-title">About this asset</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-4">
          <section className={INFO_CARD} aria-labelledby="names-title">
            <h3 id="names-title" className="text-lg">
              Description and names
            </h3>
            <p>{entry.summary}</p>
            <dl className={DL}>
              <dt>English name</dt>
              <dd>{entry.nameEn}</dd>
              <dt>Khmer name</dt>
              <dd>
                {entry.nameKm ? (
                  <span lang="km">{entry.nameKm}</span>
                ) : (
                  <span className="text-fg-muted">Not assigned. No reviewed name exists.</span>
                )}
              </dd>
              {entry.kind === "icon" ? (
                <>
                  <dt>Intended use</dt>
                  <dd>
                    {PURPOSE_LABEL[entry.asset.purpose]}. {entry.intendedUse}
                  </dd>
                </>
              ) : null}
              <dt>Cultural context</dt>
              <dd>
                {entry.culturalNotes.length > 0 ? (
                  <ul className="m-0 pl-5">
                    {entry.culturalNotes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-fg-muted">
                    None. Cultural notes are published only for reviewed artwork, with their
                    sources.
                  </span>
                )}
              </dd>
            </dl>
          </section>

          <section
            id="credits"
            className={cx(INFO_CARD, "scroll-mt-24")}
            aria-labelledby="credits-title"
          >
            <h3 id="credits-title" className="text-lg">
              Credits and reuse
            </h3>
            <dl className={DL}>
              <dt>Creator</dt>
              <dd>{entry.creator || "Not recorded"}</dd>
              <dt>Source</dt>
              <dd className="whitespace-pre-wrap">
                {entry.source ?? "None. Drawn for testing; not based on a source artwork."}
              </dd>
              <dt>Reuse terms</dt>
              <dd className="whitespace-pre-wrap">
                {entry.reuseTerms ??
                  "Not decided. Code and artwork licensing need a project decision; nothing on this page grants reuse rights."}
              </dd>
            </dl>
          </section>

          <section className={INFO_CARD} aria-labelledby="review-title">
            <h3 id="review-title" className="text-lg">
              Review and provenance
            </h3>
            <dl className={DL}>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={asset.review.status} />
              </dd>
              <dt>History</dt>
              <dd>
                {entry.publication
                  ? `Revision ${entry.publication.revision} was approved in the workflow on ${formatDate(entry.publication.approvedAt)} and published on ${formatDate(entry.publication.publishedAt)}. That is a workflow decision, not a cultural review of Khmer artwork.`
                  : "No review has been recorded."}
              </dd>
              {entry.publication ? (
                <>
                  <dt>Review scope</dt>
                  <dd>{entry.publication.reviewScope}</dd>
                  <dt>Publication record</dt>
                  <dd>
                    <code>{entry.publication.record}</code>
                  </dd>
                  <dt>Source file</dt>
                  <dd>
                    SHA-256 <code className="break-all">{entry.publication.sourceSha256}</code>,
                    converted by <code>{entry.publication.converter}</code>
                  </dd>
                </>
              ) : null}
              <dt>Provenance</dt>
              <dd>{provenanceNote}</dd>
            </dl>
          </section>

          <section className={INFO_CARD} aria-labelledby="tech-title">
            <h3 id="tech-title" className="text-lg">
              Technical details
            </h3>
            <dl className={DL}>
              <dt>Asset ID</dt>
              <dd>
                <code>{asset.id}</code>
              </dd>
              <dt>Revision</dt>
              <dd>
                <code>{asset.revision}</code>
              </dd>
              <dt>Schema</dt>
              <dd>
                Version {asset.kind === "icon" ? ICON_SCHEMA_VERSION : BORDER_SCHEMA_VERSION},{" "}
                <code>{asset.kind}</code>
              </dd>
              {asset.kind === "icon" ? (
                <>
                  <dt>Grid</dt>
                  <dd>
                    {asset.grid} × {asset.grid} units, {asset.shapes.length} shapes
                  </dd>
                  <dt>Size</dt>
                  <dd>
                    {asset.size.min}–{asset.size.max}px (default {asset.size.default}px)
                  </dd>
                </>
              ) : (
                <>
                  <dt>Repeat unit</dt>
                  <dd>
                    {asset.repeatUnit.width} × {asset.repeatUnit.height} units,{" "}
                    {asset.shapes.length} shapes
                  </dd>
                  <dt>Motif size</dt>
                  <dd>
                    {asset.motifSize.min}–{asset.motifSize.max}px (default {asset.motifSize.default}
                    px)
                  </dd>
                </>
              )}
              <dt>Default color</dt>
              <dd>
                <code>{asset.color.default}</code>
              </dd>
              <dt>Import</dt>
              <dd>
                {entry.importPath ? (
                  <code>{entry.importPath}</code>
                ) : (
                  <span className="text-fg-muted">
                    No package export. Publishing on the website does not create one; download the
                    SVG or PNG instead.
                  </span>
                )}
              </dd>
            </dl>
          </section>
        </div>
      </section>
    </div>
  );
}
