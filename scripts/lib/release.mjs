/**
 * Rules for turning culturally approved catalog publications into package
 * assets. No file or network access here: `release-assets.mjs` supplies the
 * catalog's answers and writes the result, so every rule can be tested alone.
 */
import { createHash } from "node:crypto";

export const MANIFEST_VERSION = 1;
export const PACKAGE_NAME = "kbach-khmer";

/** A reason not to release, written for the person running the command. */
export class ReleaseError extends Error {}

function refuse(message) {
  throw new ReleaseError(message);
}

/** JSON with sorted keys, so equal data always gives equal text. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value === "object" && value !== null) {
    const fields = Object.keys(value).sort();
    return `{${fields.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** Checksum of an asset definition, independent of formatting and key order. */
export function definitionSha256(definition) {
  return createHash("sha256").update(canonicalJson(definition)).digest("hex");
}

const RESERVED = new Set(
  (
    "arguments await break case catch class const continue debugger default delete do else enum eval " +
    "export extends false finally for function if implements import in instanceof interface let new " +
    "null package private protected public return static super switch this throw true try typeof " +
    "undefined var void while with yield"
  ).split(" "),
);

/** JavaScript export name for a kebab-case asset ID, e.g. `gate-icon` → `gateIcon`. */
export function exportNameFor(id) {
  const name = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
  if (/^[a-z]/.test(name) && !RESERVED.has(name)) return name;
  return `asset${name[0].toUpperCase()}${name.slice(1)}`;
}

function parseVersion(version) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version ?? "");
  if (!match) refuse(`"${version}" is not a version like 0.1.0.`);
  return match.slice(1).map(Number);
}

function isNewer(a, b) {
  const [x, y] = [parseVersion(a), parseVersion(b)];
  const i = x.findIndex((part, index) => part !== y[index]);
  return i !== -1 && x[i] > y[i];
}

const revisionNumber = (revision) => Number(revision.slice(1));

const pick = (value, keys) => Object.fromEntries(keys.map((key) => [key, value[key]]));

const SHAPE_KEYS = {
  rect: ["type", "x", "y", "width", "height"],
  polygon: ["type", "points"],
  circle: ["type", "cx", "cy", "r"],
  outline: ["type", "contours"],
};

/** One shape with its keys in a fixed order, so the same drawing has one checksum. */
function shapeDefinition(shape) {
  const definition = pick(shape, SHAPE_KEYS[shape.type]);
  if (shape.type === "outline") {
    definition.contours = shape.contours.map((c) => pick(c, ["start", "segments", "hole"]));
  }
  return definition;
}

/**
 * Check one item of the public catalog and return its definition as the
 * library accepted it. The filter in the request is not trusted: every fact
 * the release depends on is checked again here.
 */
function checkPublication(item, library) {
  const id = typeof item?.id === "string" ? item.id : "(no ID)";
  const { publication } = item ?? {};
  if (publication?.culturalReview !== "approved")
    refuse(`${id} has no recorded cultural approval.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(publication.culturallyReviewedOn ?? "")) {
    refuse(`${id} has a cultural approval without a date.`);
  }
  let asset;
  try {
    if (item.kind === "icon") asset = library.validateIconAsset(item.asset);
    else if (item.kind === "horizontal-border") asset = library.validateBorderAsset(item.asset);
    else if (item.kind === "repeating-pattern") asset = library.validatePatternAsset(item.asset);
    else if (item.kind === "loader") asset = library.validateLoaderAsset(item.asset);
    else refuse(`${id} is a ${item.kind}, which the package cannot contain.`);
  } catch (error) {
    if (error instanceof library.KbachKhmerError) {
      refuse(`The library refused ${id}: ${error.message}`);
    }
    throw error;
  }
  const { provenance } = asset;
  if (provenance.kind !== "catalog-publication") refuse(`${id} is not a catalog publication.`);
  if (id.startsWith("dev-")) refuse(`${id} uses the prefix reserved for test shapes.`);
  const record = `${id}/${item.revision}`;
  if (
    asset.id !== id ||
    asset.revision !== item.revision ||
    provenance.publication !== record ||
    publication.record !== record ||
    provenance.sourceSha256 !== publication.sourceSha256
  ) {
    refuse(`${id} has publication details that do not match its definition.`);
  }
  for (const key of ["nameEn", "creator", "source", "reuseTerms"]) {
    if (typeof item[key] !== "string" || item[key].trim() === "") refuse(`${id} has no ${key}.`);
  }
  return asset;
}

/** What an application sees when it draws the asset with default settings. */
function output(asset, library) {
  if (asset.kind === "icon") return library.renderIcon(asset).svg;
  if (asset.kind === "loader") return library.renderLoader(asset).svg;
  if (asset.kind === "repeating-pattern") return library.renderPattern(asset).cssText;
  return library.renderBorder(asset).cssText;
}

/** What each kind of asset draws, with the keys always in the same order. */
function drawingDefinition(asset) {
  if (asset.kind === "loader") {
    return {
      area: pick(asset.area, ["width", "height"]),
      parts: asset.parts.map(({ shapes, step, motions }) => ({
        shapes: shapes.map(shapeDefinition),
        step,
        motions: motions.map((motion) =>
          pick(
            motion,
            MOTION_KEYS.filter((key) => key in motion),
          ),
        ),
      })),
      duration: pick(asset.duration, ["default", "min", "max"]),
    };
  }
  const shapes = asset.shapes.map(shapeDefinition);
  return asset.kind === "icon"
    ? { grid: asset.grid, shapes, purpose: asset.purpose }
    : { repeatUnit: pick(asset.repeatUnit, ["width", "height"]), shapes };
}

const MOTION_KEYS = [
  "type",
  "center",
  "turns",
  "direction",
  "distance",
  "from",
  "to",
  "x",
  "y",
  "phase",
  "times",
];

/** The package's definition: the published drawing with release provenance. */
function releaseDefinition(asset, reviewedOn, since) {
  const { provenance } = asset;
  const range = (value) => pick(value, ["default", "min", "max"]);
  return {
    ...pick(asset, ["schemaVersion", "kind", "id", "revision", "label"]),
    ...drawingDefinition(asset),
    color: { default: asset.color.default },
    ...("motifSize" in asset ? { motifSize: range(asset.motifSize) } : { size: range(asset.size) }),
    provenance: {
      kind: "release-snapshot",
      releaseManifest: `${PACKAGE_NAME}@${since}`,
      note: `Released from catalog publication ${provenance.publication}. Cultural approval dated ${reviewedOn}. Source file SHA-256 ${provenance.sourceSha256}.`,
    },
    review: { status: "approved" },
  };
}

function releaseEntry(item, asset, library, since) {
  const { culturallyReviewedOn } = item.publication;
  const definition = releaseDefinition(asset, culturallyReviewedOn, since);
  if (asset.kind === "icon") library.validateIconAsset(definition);
  else if (asset.kind === "repeating-pattern") library.validatePatternAsset(definition);
  else if (asset.kind === "loader") library.validateLoaderAsset(definition);
  else library.validateBorderAsset(definition);
  if (output(definition, library) !== output(asset, library)) {
    refuse(`${asset.id} would not look the same in the package as in the catalog.`);
  }
  const entry = {
    id: asset.id,
    kind: asset.kind,
    revision: asset.revision,
    /** The first package version that contains this revision. */
    since,
    importPath: `${PACKAGE_NAME}/assets/${asset.id}`,
    exportName: exportNameFor(asset.id),
    nameEn: item.nameEn,
    nameKm: item.nameKm ?? null,
    creator: item.creator,
    source: item.source,
    reuseTerms: item.reuseTerms,
    publication: item.publication.record,
    publishedAt: item.publishedAt,
    culturallyReviewedOn,
    sourceSha256: item.publication.sourceSha256,
    definitionSha256: definitionSha256(definition),
  };
  return { entry, definition };
}

/**
 * Work out the next release.
 *
 * @param manifest current release manifest
 * @param currentVersion version in the library's package.json
 * @param items culturally approved items of the public catalog
 * @param version version of the release being prepared
 * @param only IDs to take from the catalog, or null for all; others stay as released
 * @param remove IDs of released assets to leave out from now on
 * @param library the built library (validators and renderers)
 * @returns `manifest`, the `definitions` to write by ID, IDs `removed`, readable
 *   `changes` and `warnings`. With no changes the manifest is the current one.
 */
export function planRelease({
  manifest,
  currentVersion,
  items,
  version,
  only = null,
  remove = [],
  library,
}) {
  if (manifest.manifestVersion !== MANIFEST_VERSION || manifest.package !== PACKAGE_NAME) {
    refuse("The release manifest has an unknown format.");
  }
  parseVersion(version);
  const released = new Map(manifest.assets.map((entry) => [entry.id, entry]));
  const available = new Map();
  for (const item of items) {
    if (available.has(item.id)) refuse(`The catalog listed ${item.id} twice.`);
    available.set(item.id, item);
  }
  for (const id of remove) {
    if (!released.has(id)) refuse(`${id} is not in the package, so it cannot be removed.`);
    if (only?.includes(id)) refuse(`${id} cannot be both released and removed.`);
  }
  for (const id of only ?? []) {
    if (!available.has(id)) refuse(`${id} is not a published, culturally approved asset.`);
  }
  if (!only) {
    for (const id of released.keys()) {
      if (available.has(id) || remove.includes(id)) continue;
      refuse(
        `${id} is in the package but is no longer a culturally approved catalog asset. ` +
          `Use --remove ${id} to leave it out, or --only to release other assets.`,
      );
    }
  }

  const next = new Map(released);
  const definitions = new Map();
  const changes = [];
  for (const id of remove) {
    next.delete(id);
    changes.push(`remove ${id} ${released.get(id).revision}`);
  }
  for (const id of only ?? available.keys()) {
    if (remove.includes(id)) continue;
    const item = available.get(id);
    const asset = checkPublication(item, library);
    const current = released.get(id);
    if (current?.revision === item.revision) {
      const { entry } = releaseEntry(item, asset, library, current.since);
      if (canonicalJson(entry) !== canonicalJson(current)) {
        refuse(`${id} ${item.revision} is already released with different content.`);
      }
      continue;
    }
    if (current && revisionNumber(item.revision) < revisionNumber(current.revision)) {
      refuse(`${id} ${current.revision} is released, but the catalog shows ${item.revision}.`);
    }
    const { entry, definition } = releaseEntry(item, asset, library, version);
    next.set(id, entry);
    definitions.set(id, definition);
    changes.push(
      current
        ? `update ${id} ${current.revision} → ${entry.revision}`
        : `add ${id} ${entry.revision}`,
    );
  }

  const assets = [...next.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  const warnings = assets
    .filter((entry) => /^\s*(not|un)[ -]?decided\b/i.test(entry.reuseTerms))
    .map((entry) => `${entry.id} has undecided reuse terms. Decide them before publishing to npm.`);
  if (changes.length === 0) return { manifest, definitions, removed: [], changes, warnings };
  if (!isNewer(version, currentVersion)) {
    refuse(
      `The assets changed since version ${currentVersion}, so the new version must be higher ` +
        `than that. ${version} is not.`,
    );
  }
  return {
    manifest: { ...manifest, packageVersion: version, assets },
    definitions,
    removed: remove,
    changes,
    warnings,
  };
}

/** The library's type for each kind of asset. */
export const ASSET_TYPES = {
  icon: "IconAsset",
  "horizontal-border": "HorizontalBorderAsset",
  "repeating-pattern": "RepeatingPatternAsset",
  loader: "LoaderAsset",
};

/** TypeScript source of one released asset, before formatting. */
export function assetSource(entry, definition) {
  const type = ASSET_TYPES[entry.kind];
  // Names and credits come from submitters, so they appear only inside string literals.
  return `/**
 * GENERATED by scripts/release-assets.mjs. Do not edit.
 *
 * Catalog publication ${entry.publication}. Names, credits, reuse terms and
 * checksums are in release-manifest.json.
 */
import type { ${type} } from "../engine/contract.js";

export const ${entry.exportName}: ${type} = ${JSON.stringify(definition)};
`;
}

/** The library's package.json with the manifest's version and asset exports. */
export function packageJsonFor(packageJson, manifest) {
  const exports = {};
  for (const [path, target] of Object.entries(packageJson.exports)) {
    if (path.startsWith("./assets/")) continue;
    if (path === "./release-manifest.json") {
      for (const { id } of manifest.assets) {
        exports[`./assets/${id}`] = {
          types: `./dist/assets/${id}.d.ts`,
          import: `./dist/assets/${id}.js`,
        };
      }
    }
    exports[path] = target;
  }
  return { ...packageJson, version: manifest.packageVersion, exports };
}
