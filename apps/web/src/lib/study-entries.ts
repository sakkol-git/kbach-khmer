/**
 * The package's studies as catalog entries, for pages that draw a piece from
 * the npm package instead of the catalog server. Only server code imports this
 * file: it holds every study, which is too much to send to a browser.
 */
import type { BorderEntry, CatalogEntry, Exported, IconEntry } from "./catalog";
import type { CulturalClaim } from "./claims";
import type { LiveSample } from "./live-example";
import { findStudy } from "./studies";

/** The border the homepage follows. The first reviewed border should replace it. */
const HOME_BORDER = "kbach-angkor-border";

/** The other pieces on the homepage: three borders, then icons. */
const HOME_COLLECTION = [
  "phni-tes-border",
  "young-naga-border",
  "snail-shell-border",
  "angkor-wat",
  "naga-head",
  "romduol",
  "hangsa",
  "kala-face",
  "lotus-bud",
  "bodhi-leaf",
  "chapei",
];

export function studyEntry(id: string): Exported<CatalogEntry> | null {
  const study = findStudy(id);
  if (!study) return null;
  const { asset, record } = study;
  const base = {
    id,
    nameKm: record.nameKm || null,
    nameEn: record.nameEn,
    summary: record.summary,
    creator: record.creator,
    source: record.source,
    reuseTerms: record.reuseTerms,
    culturalClaims: record.culturalClaims as readonly CulturalClaim[],
    importPath: record.importPath,
    exportName: record.exportName,
    isDevelopmentFixture: false,
    publication: null,
    release: null,
  };
  return asset.kind === "icon"
    ? ({
        ...base,
        kind: "icon",
        category: "icon",
        asset,
        intendedUse: "It labels no action. Hide it from assistive technology where it is used.",
        exampleAction: null,
      } satisfies Exported<IconEntry>)
    : ({ ...base, kind: "border", category: "border", asset } satisfies Exported<BorderEntry>);
}

export function homeBorder(): Exported<BorderEntry> {
  const entry = studyEntry(HOME_BORDER);
  if (entry?.kind !== "border") throw new Error(`The package has no border ${HOME_BORDER}.`);
  return entry;
}

export function studyEntries(ids: readonly string[]): Exported<CatalogEntry>[] {
  return ids.map((id) => {
    const entry = studyEntry(id);
    if (!entry) throw new Error(`The package has no study ${id}.`);
    return entry;
  });
}

export function homeCollection(): Exported<CatalogEntry>[] {
  return studyEntries(HOME_COLLECTION);
}

/** Studies for a live docs example, without the record it does not show. */
export function liveSamples(...ids: readonly string[]): LiveSample[] {
  return studyEntries(ids).map(
    ({ kind, nameEn, importPath, exportName, asset }) =>
      ({ kind, nameEn, importPath, exportName, asset }) as LiveSample,
  );
}
