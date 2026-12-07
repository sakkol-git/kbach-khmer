import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BORDER_SCHEMA_VERSION } from "kbach-khmer";
import { StatusBadge } from "../../../components/StatusBadge";
import { CATALOG, findEntry } from "../../../lib/catalog";
import { Playground } from "./Playground";
import styles from "./asset.module.css";

interface AssetPageProps {
  readonly params: Promise<{ id: string }>;
}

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
    <div className="container page">
      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <ol>
          <li>
            <Link href="/catalog">Catalog</Link>
          </li>
          <li aria-current="page">{entry.nameEn}</li>
        </ol>
      </nav>

      <header className={styles.header}>
        <div className="stack">
          <h1>{entry.nameEn}</h1>
          <p className={styles.kmName}>
            {entry.nameKm ? (
              <span lang="km">{entry.nameKm}</span>
            ) : (
              <span className="muted">Khmer name: not assigned (no reviewed name exists)</span>
            )}
          </p>
          <StatusBadge status={asset.review.status} fixture={entry.isDevelopmentFixture} />
          <p className="lead">{entry.summary}</p>
        </div>
        {entry.isDevelopmentFixture ? (
          <div className="notice" role="note">
            <strong>Development fixture — not Khmer artwork</strong>
            <span>Use it to test layouts and the engine. Do not present it as Khmer ornament.</span>
          </div>
        ) : null}
      </header>

      <Playground entry={entry} />

      <div className={styles.info}>
        <section className={`card ${styles.infoCard}`} aria-labelledby="credits-title">
          <h2 id="credits-title">Credits and reuse</h2>
          <dl className={styles.dl}>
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

        <section className={`card ${styles.infoCard}`} aria-labelledby="culture-title">
          <h2 id="culture-title">Cultural context</h2>
          {entry.culturalNotes.length > 0 ? (
            <ul>
              {entry.culturalNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : (
            <p className="muted">
              None. This is a development fixture, so it has no cultural meaning to describe.
              Cultural notes are published only for reviewed artwork, with their sources.
            </p>
          )}
        </section>

        <section className={`card ${styles.infoCard}`} aria-labelledby="review-title">
          <h2 id="review-title">Review history</h2>
          <dl className={styles.dl}>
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

        <section className={`card ${styles.infoCard}`} aria-labelledby="tech-title">
          <h2 id="tech-title">Technical details</h2>
          <dl className={styles.dl}>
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
