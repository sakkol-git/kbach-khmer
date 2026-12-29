import { Fragment } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { BORDER_SCHEMA_VERSION, TECHNICAL_LIMITS } from "kbach-khmer";
import { CodeBlock } from "../../../components/CodeBlock";
import { inheritedMask, TILE_EDGE, wallImages } from "../../../lib/artwork";
import { CATALOG } from "../../../lib/catalog";
import { STUDIES } from "../../../lib/studies";
import { studyEntries } from "../../../lib/study-entries";
import { LIBRARY_VERSION } from "../../../lib/version";
import { DocsPage, Section, Table } from "../parts";

export const metadata: Metadata = {
  title: "Reference",
  description: "Every function, option, limit and error of the Kbach Khmer library.",
};

/** Studies shown beside their import paths. */
const EXAMPLES = ["kbach-angkor-border", "young-naga-border", "romduol", "angkor-wat"];

type TypeName = "string" | "number" | "array" | "object";

/** The JavaScript type of an option or field. */
function Type({ name }: { readonly name: TypeName }) {
  return (
    <span className="inline-block rounded-control bg-fill px-2 py-0.5 font-mono text-caption text-fg">
      {name}
    </span>
  );
}

const ASSET_FIELDS = [
  ["id", "string", "Stable lowercase kebab-case identifier, kept across revisions"],
  ["revision", "string", "Identifier of this exact geometry and metadata revision"],
  ["label", "string", "Technical label. Not a reviewed Khmer or English name"],
  ["repeatUnit", "object", "{ width, height } in user units; one tile's viewBox"],
  [
    "shapes",
    "array",
    "rect, polygon, circle or outline shapes inside the repeat unit. An outline has curves and cut-outs",
  ],
  ["color", "object", "{ default } — the single editable color slot, #RRGGBB"],
  ["motifSize", "object", "{ default, min, max } in CSS pixels of repeat-unit width"],
  [
    "provenance",
    "object",
    "development-fixture, release-snapshot for approved assets, or catalog-publication for assets published by the API (always not-reviewed here; the catalog records their cultural review)",
  ],
  ["review", "object", "{ status: not-reviewed | approved }"],
] as const;

const ERRORS = `import { KbachKhmerError, renderBorder } from "kbach-khmer";
import { kbachAngkorBorder } from "kbach-khmer/studies/kbach-angkor-border";

try {
  renderBorder(kbachAngkorBorder, { color: "red" });
} catch (error) {
  if (error instanceof KbachKhmerError) {
    error.code; // "INVALID_OPTION"
    error.path; // "options.color"
  }
}`;

const OPTIONS = [
  [
    <>
      <code>color</code>
    </>,
    <>
      <Type name="string" />
    </>,
    <>
      <code>#RRGGBB</code> hex, case-insensitive. Defaults to the asset&apos;s color.
    </>,
  ],
  [
    <>
      <code>motifSize</code>
    </>,
    <>
      <Type name="number" />
    </>,
    <>
      Width of one repeat unit in CSS pixels. Fractions allowed, within the asset&apos;s own range.
      Height follows the aspect ratio.
    </>,
  ],
];

const ICON_OPTIONS = [
  [
    <code key="n">color</code>,
    <Type key="t" name="string" />,
    <>
      <code>#RRGGBB</code> hex. Defaults to the icon&apos;s color.
    </>,
  ],
  [
    <code key="n">size</code>,
    <Type key="t" name="number" />,
    "Width and height in CSS pixels, within the icon's own range.",
  ],
];

const LIMITS = [
  [
    <>Motif size</>,
    <>
      {TECHNICAL_LIMITS.minMotifSize}–{TECHNICAL_LIMITS.maxMotifSize} CSS px
    </>,
  ],
  [<>SVG export width and height</>, <>up to {TECHNICAL_LIMITS.maxExportDimension} px</>],
  [<>PNG export (website only)</>, <>up to 4096 px per side</>],
  [<>Shapes per repeat unit</>, <>{TECHNICAL_LIMITS.maxShapes}</>],
  [<>Points per polygon</>, <>{TECHNICAL_LIMITS.maxPolygonPoints}</>],
  [<>Contours per outline</>, <>{TECHNICAL_LIMITS.maxOutlineContours}</>],
  [<>Outline segments per drawing</>, <>{TECHNICAL_LIMITS.maxOutlineSegments}</>],
  [<>Exported SVG file</>, <>up to {TECHNICAL_LIMITS.maxExportBytes / 1_000_000} MB</>],
  [<>Repeat-unit dimension</>, <>{TECHNICAL_LIMITS.maxRepeatUnitDimension} user units</>],
  [<>Identifier length</>, <>{TECHNICAL_LIMITS.maxIdentifierLength} characters</>],
];

const ERROR_CODES = [
  [
    <>
      <code>INVALID_OPTION</code>
    </>,
    <>A missing, wrongly typed or out-of-range option</>,
  ],
  [
    <>
      <code>EXPORT_TOO_LARGE</code>
    </>,
    <>
      A detailed motif repeats so often that the file would pass the size limit. Use a larger motif
      size or a narrower border
    </>,
  ],
  [
    <>
      <code>UNKNOWN_OPTION</code>
    </>,
    <>
      An option the function does not support, such as <code>colour</code>
    </>,
  ],
  [
    <>
      <code>INVALID_ASSET</code>
    </>,
    <>A malformed asset definition</>,
  ],
  [
    <>
      <code>UNSUPPORTED_SCHEMA_VERSION</code>
    </>,
    <>
      An asset <code>schemaVersion</code> other than {BORDER_SCHEMA_VERSION}
    </>,
  ],
];

export default function DocsReference() {
  return (
    <DocsPage
      title="Reference"
      lead={`Every function, option, limit and error in version ${LIBRARY_VERSION}.`}
    >
      <Section id="render-border" title="renderBorder">
        <p>
          <code>renderBorder(asset, options?)</code> draws one repeat and returns the CSS that
          repeats it.
        </p>
        <Table label="renderBorder options" columns={["Option", "Type", "Rule"]} rows={OPTIONS} />
        <p>
          Returns <code>tileSvg</code>, <code>backgroundImage</code>, <code>backgroundRepeat</code>,{" "}
          <code>backgroundSize</code>, <code>backgroundPosition</code>, <code>height</code> and{" "}
          <code>cssText</code>, plus the resolved <code>color</code>, <code>motifSize</code>,{" "}
          <code>tileWidth</code> and <code>tileHeight</code>.
        </p>
      </Section>

      <Section id="export-border-svg" title="exportBorderSvg">
        <p>
          <code>exportBorderSvg(asset, options)</code> draws a whole border as a file.
        </p>
        <p>
          Takes the same options plus a required <code>width</code> and an optional{" "}
          <code>height</code> in whole pixels. Returns a standalone SVG document with its{" "}
          <code>width</code>, <code>height</code>, <code>tileCount</code> and a deterministic{" "}
          <code>fileName</code>.
        </p>
      </Section>

      <Section id="render-icon" title="renderIcon">
        <p>
          <code>renderIcon(asset, options?)</code> draws an icon.
        </p>
        <Table
          label="renderIcon options"
          columns={["Option", "Type", "Rule"]}
          rows={ICON_OPTIONS}
        />
        <p>
          Returns <code>svg</code>, <code>dataUrl</code> and <code>fileName</code>, plus the
          resolved <code>color</code> and <code>size</code>.
        </p>
      </Section>

      <Section id="other-exports" title="Other exports">
        <ul>
          <li>
            <code>validateBorderAsset(value)</code> checks an unknown value against the asset
            contract and returns it typed.
          </li>
          <li>
            <code>isHexColor(value)</code> is <code>true</code> for a <code>#RRGGBB</code> string.
          </li>
          <li>
            <code>BORDER_SCHEMA_VERSION</code> is <code>{BORDER_SCHEMA_VERSION}</code>.
          </li>
          <li>
            <code>TECHNICAL_LIMITS</code>, below.
          </li>
        </ul>
      </Section>

      <Section id="technical-limits" title="Technical limits">
        <p className="text-fg-muted">
          These protect memory and output size. They are not cultural or design rules, and each
          asset declares a narrower motif range.
        </p>
        <Table label="Technical limits" columns={["Limit", "Value"]} rows={LIMITS} />
      </Section>

      <Section id="errors" title="Errors">
        <p>
          Invalid input throws a <code>KbachKhmerError</code> with a <code>code</code>, the
          offending <code>path</code> and a readable message.
        </p>
        <Table label="Error codes" columns={["Code", "When"]} rows={ERROR_CODES} />
        <CodeBlock code={ERRORS} title="errors.js" label="error handling code" />
      </Section>

      <Section id="asset-contract" title="Asset contract">
        <p>
          An asset is plain data. These are the fields of a border, kind{" "}
          <code>horizontal-border</code>, in schema version {BORDER_SCHEMA_VERSION}.
        </p>
        <Table
          label="Asset fields"
          columns={["Field", "Type", "Meaning"]}
          rows={ASSET_FIELDS.map(([field, type, meaning]) => [
            <code key="f">{field}</code>,
            <Type key="t" name={type} />,
            meaning,
          ])}
        />
        <p className="text-fg-muted">
          The library does not read SVG files. Studio converts an uploaded SVG into this data.
        </p>
      </Section>

      <Section id="fixtures" title="Artwork in the package">
        <p>
          The package has {STUDIES.length} AI-drawn studies of named Khmer ornaments. No Khmer
          specialist has reviewed them, and their reuse terms are not decided. These are a few;{" "}
          <Link href="/docs/studies">see all {STUDIES.length}</Link>.
        </p>
        <ul className="docs-fixtures">
          {studyEntries(EXAMPLES).map((entry) => (
            <li key={entry.id} style={wallImages(entry).art}>
              <span
                aria-hidden="true"
                className={entry.kind === "icon" ? "size-control" : "h-12"}
                style={{ ...inheritedMask(entry.kind === "border"), ...TILE_EDGE }}
              />
              <Link href={`/docs/studies/${entry.id}`} className="font-medium">
                {entry.nameEn}
              </Link>
              <code>{entry.importPath}</code>
            </li>
          ))}
        </ul>
        <p>
          It also has {CATALOG.length} geometric shapes for testing rendering, seams and sizes. They
          are <strong>not Khmer artwork</strong>, and they use the MIT License:{" "}
          {CATALOG.map((entry, index) => (
            <Fragment key={entry.id}>
              {index > 0 ? ", " : ""}
              <Link href={`/assets/${entry.id}`}>{entry.exportName}</Link>
            </Fragment>
          ))}
          .
        </p>
        <p>
          Reviewed artwork is released at its own import path, such as{" "}
          <code>kbach-khmer/assets/&lt;asset-id&gt;</code>. Its catalog page shows the import code
          when the package contains that revision. Do not present a study or a test shape as
          authentic Khmer artwork.
        </p>
      </Section>

      <Section id="versions" title="Versions">
        <Table
          label="Version details"
          columns={["Part", "Version"]}
          rows={[
            ["Library", `kbach-khmer ${LIBRARY_VERSION} (on npm)`],
            ["Asset schema", `Version ${BORDER_SCHEMA_VERSION}`],
            ["Node.js", "22.12 or later"],
            ["Module format", "ESM with TypeScript declarations"],
          ]}
        />
      </Section>
    </DocsPage>
  );
}
