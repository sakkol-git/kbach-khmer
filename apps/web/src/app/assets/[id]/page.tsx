import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BORDER_SCHEMA_VERSION } from "kbach-khmer";
import { StatusBadge } from "../../../components/StatusBadge";
import { CARD, LEAD, NOTICE, cx } from "../../../components/ui";
import { CATALOG, findEntry } from "../../../lib/catalog";
import { Playground } from "./Playground";

interface AssetPageProps {
  readonly params: Promise<{ id: string }>;
}

const INFO_CARD = cx(CARD, "grid content-start gap-4 p-6");
// Term/definition grid; stacks on narrow screens.
const DL =
  "m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(7rem,auto)_1fr] sm:gap-y-3 [&_dt]:text-fg-muted [&_dd]:m-0 [&_dd]:mb-2 sm:[&_dd]:mb-0 [&_dd]:min-w-0";

export const dynamicParams = false;

export function generateStaticParams() {
  return CATALOG.map((entry) => ({ id: entry.id }));
}

export async function generateMetadata({ params }: AssetPageProps): Promise<Metadata> {
  const entry = findEntry((await params).id);
  if (!entry) return { title: "Asset not found" };
  return { title: entry.nameEn, description: entry.summary };
}

export default async function AssetPage({ params }: AssetPageProps) {
  const entry = findEntry((await params).id);
  if (!entry) notFound();
  const { asset } = entry;
  const provenanceNote = asset.provenance.note;

  return (
    <div className="container-page pt-12 pb-20">
      <nav aria-label="Breadcrumb">
        <ol className="m-0 mb-6 flex list-none flex-wrap gap-2 p-0 text-sm text-fg-muted [&_li+li]:before:mr-2 [&_li+li]:before:content-['/']">
          <li>
            <Link href="/catalog">Catalog</Link>
          </li>
          <li aria-current="page">{entry.nameEn}</li>
        </ol>
      </nav>

      <header className="mb-12 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <h1>{entry.nameEn}</h1>
          <p className="text-lg">
            {entry.nameKm ? (
              <span lang="km">{entry.nameKm}</span>
            ) : (
              <span className="text-fg-muted">
                Khmer name: not assigned (no reviewed name exists)
              </span>
            )}
          </p>
          <StatusBadge status={asset.review.status} fixture={entry.isDevelopmentFixture} />
          <p className={LEAD}>{entry.summary}</p>
        </div>
        {entry.isDevelopmentFixture ? (
          <div className={NOTICE} role="note">
            <strong>Development fixture — not Khmer artwork</strong>
            <span>Use it to test layouts and the engine. Do not present it as Khmer ornament.</span>
          </div>
        ) : null}
      </header>

      <Playground entry={entry} />

      <div className="mt-16 grid grid-cols-[repeat(auto-fit,minmax(min(100%,380px),1fr))] gap-4">
        <section className={INFO_CARD} aria-labelledby="credits-title">
          <h2 id="credits-title" className="text-lg">
            Credits and reuse
          </h2>
          <dl className={DL}>
            <dt>Creator</dt>
            <dd>{entry.creator || "Not recorded"}</dd>
            <dt>Source</dt>
            <dd>{entry.source ?? "None. Drawn for testing; not based on a source artwork."}</dd>
            <dt>Reuse terms</dt>
            <dd>
              {entry.reuseTerms ??
                "Not decided. Code and artwork licensing need a project decision; nothing on this page grants reuse rights."}
            </dd>
          </dl>
        </section>

        <section className={INFO_CARD} aria-labelledby="culture-title">
          <h2 id="culture-title" className="text-lg">
            Cultural context
          </h2>
          {entry.culturalNotes.length > 0 ? (
            <ul className="m-0 pl-5">
              {entry.culturalNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : (
            <p className="text-fg-muted">
              None. This is a development fixture, so it has no cultural meaning to describe.
              Cultural notes are published only for reviewed artwork, with their sources.
            </p>
          )}
        </section>

        <section className={INFO_CARD} aria-labelledby="review-title">
          <h2 id="review-title" className="text-lg">
            Review history
          </h2>
          <dl className={DL}>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={asset.review.status} />
            </dd>
            <dt>History</dt>
            <dd>No review has been recorded.</dd>
            <dt>Provenance</dt>
            <dd>{provenanceNote}</dd>
          </dl>
        </section>

        <section className={INFO_CARD} aria-labelledby="tech-title">
          <h2 id="tech-title" className="text-lg">
            Technical details
          </h2>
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
              Version {BORDER_SCHEMA_VERSION}, <code>{asset.kind}</code>
            </dd>
            <dt>Repeat unit</dt>
            <dd>
              {asset.repeatUnit.width} × {asset.repeatUnit.height} units, {asset.shapes.length}{" "}
              shapes
            </dd>
            <dt>Default color</dt>
            <dd>
              <code>{asset.color.default}</code>
            </dd>
            <dt>Motif size</dt>
            <dd>
              {asset.motifSize.min}–{asset.motifSize.max}px (default {asset.motifSize.default}px)
            </dd>
            <dt>Import</dt>
            <dd>
              <code>{entry.importPath}</code>
            </dd>
          </dl>
        </section>
      </div>
    </div>
  );
}
