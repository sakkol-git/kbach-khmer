/**
 * Public view of the workflow: turns each published demonstration revision
 * into a catalog entry. Only `publicRevisions` decides what is visible, so
 * drafts, submitted, changes-requested and approved-but-unpublished revisions
 * never reach the catalog or a public URL.
 */
import type { IconEntry } from "../catalog";
import {
  demoPublishable,
  publicRevisions,
  revisionAsset,
  type Revision,
  type WorkflowAsset,
  type WorkflowState,
} from "./model";

const INTENDED_USE = {
  functional:
    "Functional: labels an action or object. Give it an accessible name where it is used.",
  decorative: "Decorative: adds visual character only. Hide it from assistive technology.",
} as const;

export function demoEntry(asset: WorkflowAsset, revision: Revision): IconEntry {
  const icon = revisionAsset(asset, revision);
  const { fields } = revision;
  return {
    kind: "icon",
    category: "icon",
    id: asset.id,
    asset: icon,
    nameKm: fields.nameKm || null,
    nameEn: fields.nameEn,
    aliases: ["demo", "demonstration"],
    summary: fields.summary || "Demonstration icon published through the local workflow.",
    creator: fields.creator,
    source: fields.source,
    reuseTerms: fields.reuseTerms,
    culturalNotes: [],
    importPath: null,
    exportName: null,
    isDevelopmentFixture: false,
    isDemo: true,
    intendedUse: INTENDED_USE[icon.purpose],
    exampleAction: icon.purpose === "functional" ? "Open" : null,
  };
}

/** Catalog entries for every published demonstration icon (published revision only). */
export function publicDemoEntries(state: WorkflowState): IconEntry[] {
  return publicRevisions(state)
    .filter(({ asset, revision }) => demoPublishable(asset, revision))
    .map(({ asset, revision }) => demoEntry(asset, revision));
}

/** The public entry for an ID, or `undefined` if nothing is published under it. */
export function findPublicDemoEntry(state: WorkflowState, id: string): IconEntry | undefined {
  return publicDemoEntries(state).find((entry) => entry.id === id);
}
