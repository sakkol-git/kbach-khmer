/**
 * The package's pattern studies with their records. Like the other studies,
 * they are AI drawings that no specialist has reviewed. Only server code
 * imports this file.
 */
import type { RepeatingPatternAsset } from "kbach-khmer";
import records from "kbach-khmer/studies.json";
import { jasmineNetPattern } from "kbach-khmer/studies/jasmine-net-pattern";
import type { PatternSample } from "./live-example";

const DEFINITIONS: readonly RepeatingPatternAsset[] = [jasmineNetPattern];

export interface Pattern {
  readonly record: (typeof records.patterns)[number];
  readonly asset: RepeatingPatternAsset;
}

export const PATTERNS: readonly Pattern[] = records.patterns.map((record) => {
  const asset = DEFINITIONS.find(({ id }) => id === record.id);
  if (!asset) throw new Error(`No pattern definition for ${record.id}.`);
  return { record, asset };
});

/** The pattern made from exactly this SVG file, if the package has one. */
export function packagePatternFromSource(sha256: string | undefined): Pattern["record"] | null {
  return records.patterns.find(({ sourceSha256 }) => sourceSha256 === sha256) ?? null;
}

/** Patterns for a live docs example, without the record it does not show. */
export function patternSamples(...ids: readonly string[]): PatternSample[] {
  return ids.map((id) => {
    const pattern = PATTERNS.find(({ asset }) => asset.id === id);
    if (!pattern) throw new Error(`The package has no pattern ${id}.`);
    const { nameEn, importPath, exportName } = pattern.record;
    return { kind: "pattern", nameEn, importPath, exportName, asset: pattern.asset };
  });
}
