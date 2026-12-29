import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { BORDER_SCHEMA_VERSION, TECHNICAL_LIMITS } from "kbach-khmer";
import { CodeBlock } from "../../components/CodeBlock";
import { CodeTabs } from "../../components/CodeTabs";
import { LEAD, NOTICE, TABLE, TABLE_WRAP, TD, TH, cx } from "../../components/ui";
import { inkMask } from "../../lib/artwork";
import { BORDERS, CATALOG } from "../../lib/catalog";
import { javascriptSnippet, reactSnippet, vueSnippet } from "../../lib/snippets";
import { LIBRARY_VERSION } from "../../lib/version";
import { Contents, type ContentsEntry } from "./Contents";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Install and use the Kbach Khmer library (pre-release).",
};

const SECTIONS = [
  { id: "status", title: "Status" },
  { id: "install", title: "Install" },
  { id: "quick-start", title: "Quick start" },
  {
    id: "api",
    title: "API",
    children: [
      { id: "render-border", title: "renderBorder" },
      { id: "export-border-svg", title: "exportBorderSvg" },
      { id: "other-exports", title: "Other exports" },
      { id: "technical-limits", title: "Technical limits" },
    ],
  },
  { id: "errors", title: "Errors" },
  { id: "asset-contract", title: "Asset contract" },
  { id: "frameworks", title: "Framework examples" },
  { id: "accessibility", title: "Accessibility" },
  { id: "fixtures", title: "Development fixtures" },
  { id: "versions", title: "Versions" },
] as const satisfies readonly ContentsEntry[];

type SectionId = (typeof SECTIONS)[number]["id"];

function Section({ id, children }: { readonly id: SectionId; readonly children: ReactNode }) {
  const title = SECTIONS.find((section) => section.id === id)?.title ?? id;
  return (
    <section id={id} className="docs-section" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="docs-title">
        <a href={`#${id}`} className="text-inherit no-underline hover:underline">
          {title}
        </a>
      </h2>
      {children}
    </section>
  );
}

const TYPE_COLORS = {
  string: "bg-success-subtle text-success-text",
  number: "bg-accent-subtle text-accent-text",
  array: "bg-warning-subtle text-warning-text",
  object: "bg-fill text-fg-muted",
} as const;

/** The JavaScript type of an option or field. */
function Type({ name }: { readonly name: keyof typeof TYPE_COLORS }) {
  return (
    <span
      className={cx(
        "inline-block rounded-sm px-1.5 py-0.5 font-mono text-xs font-medium",
        TYPE_COLORS[name],
      )}
    >
      {name}
    </span>
  );
}

const ASSET_FIELDS = [
  ["id", "string", "Stable lowercase kebab-case identifier, kept across revisions"],
  ["revision", "string", "Identifier of this exact geometry and metadata revision"],
  ["label", "string", "Technical label. Not a reviewed Khmer or English name"],
  ["repeatUnit", "object", "{ width, height } in user units; one tile's viewBox"],
  ["shapes", "array", "rect, polygon or circle shapes inside the repeat unit"],
  ["color", "object", "{ default } — the single editable color slot, #RRGGBB"],
  ["motifSize", "object", "{ default, min, max } in CSS pixels of repeat-unit width"],
  [
    "provenance",
    "object",
    "development-fixture, release-snapshot for approved assets, or catalog-publication for assets published by the API (always not-reviewed here; the catalog records their cultural review)",
  ],
  ["review", "object", "{ status: not-reviewed | approved }"],
] as const;

const FACTS = [
  ["Package", `kbach-khmer ${LIBRARY_VERSION}, unpublished`],
  ["Asset schema", `Version ${BORDER_SCHEMA_VERSION}`],
  ["Node.js", "22.12 or later"],
  ["Modules", "ESM, with TypeScript types"],
] as const;

const INSTALL = `# In a clone of this repository
pnpm install
pnpm --filter kbach-khmer build
cd packages/kbach-khmer
pnpm pack --pack-destination /tmp

# In your project
npm install /tmp/kbach-khmer-${LIBRARY_VERSION}.tgz`;

const QUICK_START = `import { renderBorder } from "kbach-khmer";
// Development fixture: test geometry, NOT Khmer artwork.
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";

const border = renderBorder(devGeometricBorder, { color: "#8B5E34", motifSize: 48 });

const element = document.querySelector(".page-border");
element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat; // "repeat-x"
element.style.backgroundSize = border.backgroundSize; // "48px 16px"
element.style.backgroundPosition = border.backgroundPosition;
element.style.height = border.height;
element.setAttribute("aria-hidden", "true"); // decorative`;

const EXPORT = `import { exportBorderSvg } from "kbach-khmer";

const file = exportBorderSvg(devGeometricBorder, { color: "#8B5E34", width: 1280 });
file.svg;      // complete SVG document, 1280 × 16 px
file.fileName; // "dev-geometric-border_dev-1_1280x16.svg"`;

const ERRORS = `import { KbachKhmerError, renderBorder } from "kbach-khmer";

try {
  renderBorder(devGeometricBorder, { color: "red" });
} catch (error) {
  if (error instanceof KbachKhmerError) {
    error.code; // "INVALID_OPTION"
    error.path; // "options.color"
  }
}`;

export default function DocsPage() {
  const [first] = BORDERS;
  if (!first) throw new Error("The catalog is empty.");
  const settings = { color: first.asset.color.default, motifSize: first.asset.motifSize.default };

  return (
    <div className="gallery docs container-page">
      <header className="docs-header">
        <h1 className="gallery-title">Documentation</h1>
        <p className={cx(LEAD, "mt-4 max-w-[56ch]")}>
          How to install and use the library during pre-release. Everything here describes version{" "}
          {LIBRARY_VERSION}.
        </p>
        <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-3 text-sm">
          {FACTS.map(([term, value]) => (
            <div key={term}>
              <dt className="text-fg-muted">{term}</dt>
              <dd className="m-0 font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="docs-nav">
        <details className="rounded-lg border border-border px-4 lg:hidden">
          <summary className="cursor-pointer py-3 text-sm font-medium">On this page</summary>
          <nav aria-label="Sections" className="pt-1 pb-4">
            <Contents entries={SECTIONS} />
          </nav>
        </details>
        <nav className="hidden lg:block" aria-labelledby="toc-title">
          <h2 id="toc-title" className="mb-3 text-sm font-medium tracking-normal">
            On this page
          </h2>
          <Contents entries={SECTIONS} />
        </nav>
      </div>

      <div className="docs-content">
        <Section id="status">
          <div className={NOTICE} role="note">
            <strong>Pre-release</strong>
            <span>
              The package is not published to npm, and its name is provisional. No reviewed Khmer
              artwork is included yet. Licensing for code and artwork has not been decided.
            </span>
          </div>
          <p>
            The rendering engine, asset contract and this website work. The package contains
            development fixtures only, so you can build and test integrations before reviewed
            artwork arrives. Assets published through the submission workflow appear in the catalog
            after a cultural review, but are not part of the package.
          </p>
        </Section>

        <Section id="install">
          <p>
            Because the package is not published, install it from a local tarball built from this
            repository. Node.js 22.12 or later is required.
          </p>
          <CodeBlock code={INSTALL} title="Terminal" label="install commands" />
          <p className="text-fg-muted">
            The package is ESM-only, ships TypeScript declarations and has no runtime dependencies.
          </p>
        </Section>

        <Section id="quick-start">
          <p>
            <code>renderBorder</code> returns one repeat tile as an SVG data URL, plus the CSS
            values that repeat it horizontally. It never touches the DOM, so you apply the values
            yourself.
          </p>
          <CodeBlock code={QUICK_START} title="main.js" label="quick start code" />
          <p>To save a complete border as a file, export it at explicit pixel dimensions:</p>
          <CodeBlock code={EXPORT} title="export.js" label="export code" />
          <p>
            Try both in the <Link href={`/assets/${first.id}`}>playground</Link>, which also exports
            PNG.
          </p>
        </Section>

        <Section id="api">
          <h3 id="render-border">
            <code>renderBorder(asset, options?)</code>
          </h3>
          <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label="Library functions">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Option
                  </th>
                  <th scope="col" className={TH}>
                    Type
                  </th>
                  <th scope="col" className={TH}>
                    Rule
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={TD}>
                    <code>color</code>
                  </td>
                  <td className={TD}>
                    <Type name="string" />
                  </td>
                  <td className={TD}>
                    <code>#RRGGBB</code> hex, case-insensitive. Defaults to the asset&apos;s color.
                  </td>
                </tr>
                <tr>
                  <td className={TD}>
                    <code>motifSize</code>
                  </td>
                  <td className={TD}>
                    <Type name="number" />
                  </td>
                  <td className={TD}>
                    Width of one repeat unit in CSS pixels. Fractions allowed, within the
                    asset&apos;s own range. Height follows the aspect ratio.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Returns <code>tileSvg</code>, <code>backgroundImage</code>,{" "}
            <code>backgroundRepeat</code>, <code>backgroundSize</code>,{" "}
            <code>backgroundPosition</code>, <code>height</code> and <code>cssText</code>, plus the
            resolved <code>color</code>, <code>motifSize</code>, <code>tileWidth</code> and{" "}
            <code>tileHeight</code>.
          </p>

          <h3 id="export-border-svg">
            <code>exportBorderSvg(asset, options)</code>
          </h3>
          <p>
            Takes the same options plus a required <code>width</code> and an optional{" "}
            <code>height</code> in whole pixels. Returns a standalone SVG document with its{" "}
            <code>width</code>, <code>height</code>, <code>tileCount</code> and a deterministic{" "}
            <code>fileName</code>.
          </p>

          <h3 id="other-exports">Other exports</h3>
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

          <h3 id="technical-limits">Technical limits</h3>
          <p className="text-fg-muted">
            These protect memory and output size. They are not cultural or design rules, and each
            asset declares a narrower motif range.
          </p>
          <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label="Technical limits">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Limit
                  </th>
                  <th scope="col" className={TH}>
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={TD}>Motif size</td>
                  <td className={TD}>
                    {TECHNICAL_LIMITS.minMotifSize}–{TECHNICAL_LIMITS.maxMotifSize} CSS px
                  </td>
                </tr>
                <tr>
                  <td className={TD}>SVG export width and height</td>
                  <td className={TD}>up to {TECHNICAL_LIMITS.maxExportDimension} px</td>
                </tr>
                <tr>
                  <td className={TD}>PNG export (website only)</td>
                  <td className={TD}>up to 4096 px per side</td>
                </tr>
                <tr>
                  <td className={TD}>Shapes per repeat unit</td>
                  <td className={TD}>{TECHNICAL_LIMITS.maxShapes}</td>
                </tr>
                <tr>
                  <td className={TD}>Points per polygon</td>
                  <td className={TD}>{TECHNICAL_LIMITS.maxPolygonPoints}</td>
                </tr>
                <tr>
                  <td className={TD}>Repeat-unit dimension</td>
                  <td className={TD}>{TECHNICAL_LIMITS.maxRepeatUnitDimension} user units</td>
                </tr>
                <tr>
                  <td className={TD}>Identifier length</td>
                  <td className={TD}>{TECHNICAL_LIMITS.maxIdentifierLength} characters</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="errors">
          <p>
            Invalid input throws a <code>KbachKhmerError</code> with a <code>code</code>, the
            offending <code>path</code> and a readable message.
          </p>
          <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label="Error codes">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Code
                  </th>
                  <th scope="col" className={TH}>
                    When
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className={TD}>
                    <code>INVALID_OPTION</code>
                  </td>
                  <td className={TD}>A missing, wrongly typed or out-of-range option</td>
                </tr>
                <tr>
                  <td className={TD}>
                    <code>UNKNOWN_OPTION</code>
                  </td>
                  <td className={TD}>
                    An option the function does not support, such as <code>colour</code>
                  </td>
                </tr>
                <tr>
                  <td className={TD}>
                    <code>INVALID_ASSET</code>
                  </td>
                  <td className={TD}>A malformed asset definition</td>
                </tr>
                <tr>
                  <td className={TD}>
                    <code>UNSUPPORTED_SCHEMA_VERSION</code>
                  </td>
                  <td className={TD}>
                    An asset <code>schemaVersion</code> other than {BORDER_SCHEMA_VERSION}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <CodeBlock code={ERRORS} title="errors.js" label="error handling code" />
        </Section>

        <Section id="asset-contract">
          <p>
            An asset is plain data. Schema version {BORDER_SCHEMA_VERSION} supports one kind,{" "}
            <code>horizontal-border</code>.
          </p>
          <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label="Asset fields">
            <table className={TABLE}>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Field
                  </th>
                  <th scope="col" className={TH}>
                    Type
                  </th>
                  <th scope="col" className={TH}>
                    Meaning
                  </th>
                </tr>
              </thead>
              <tbody>
                {ASSET_FIELDS.map(([field, type, meaning]) => (
                  <tr key={field}>
                    <td className={TD}>
                      <code>{field}</code>
                    </td>
                    <td className={TD}>
                      <Type name={type} />
                    </td>
                    <td className={TD}>{meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-fg-muted">
            The library does not parse arbitrary SVG. Validating uploaded artwork is future backend
            work.
          </p>
        </Section>

        <Section id="frameworks">
          <p>
            The library has no framework dependency. These examples use the settings shown, and the
            playground generates them for any asset and setting.
          </p>
          <CodeTabs
            label="Framework examples"
            tabs={[
              {
                id: "js",
                label: "JavaScript",
                fileName: "main.js",
                code: javascriptSnippet(first, settings),
              },
              {
                id: "vue",
                label: "Vue",
                fileName: "PageBorder.vue",
                code: vueSnippet(first, settings),
              },
              {
                id: "react",
                label: "React",
                fileName: "PageBorder.jsx",
                code: reactSnippet(first, settings),
              },
            ]}
          />
          <p className="text-fg-muted">
            Runnable vanilla and Vue examples live in <code>examples/</code> in the repository.
          </p>
        </Section>

        <Section id="accessibility">
          <ul>
            <li>
              Borders are decorative. Hide the element with{" "}
              <code>aria-hidden=&quot;true&quot;</code> and never put meaning only in the ornament.
            </li>
            <li>
              Keep enough contrast for the ornament color against its background when it marks a
              boundary, and keep text off the ornament.
            </li>
            <li>
              The output is a static image with no motion, so it is safe for people who prefer
              reduced motion.
            </li>
            <li>
              Do not rely on the ornament alone to separate sections. Keep spacing or a plain rule
              as well, so the layout still works if images are turned off.
            </li>
          </ul>
        </Section>

        <Section id="fixtures">
          <p>
            The current assets are development fixtures: simple geometric shapes drawn by the
            project to test rendering, seams and sizes. They are <strong>not Khmer artwork</strong>,
            have no cultural meaning, and have not been reviewed.
          </p>
          <ul className="docs-fixtures">
            {CATALOG.map((entry) => (
              <li key={entry.id}>
                <span
                  aria-hidden="true"
                  className={entry.kind === "icon" ? "size-8" : "h-6"}
                  style={inkMask(entry)}
                />
                <Link href={`/assets/${entry.id}`} className="font-medium">
                  {entry.nameEn}
                </Link>
                <code>{entry.importPath}</code>
              </li>
            ))}
          </ul>
          <p>
            Reviewed artwork is released at its own import path, such as{" "}
            <code>kbach-khmer/assets/&lt;asset-id&gt;</code>. Its catalog page shows the import code
            when the package contains that revision. Do not ship fixtures as Khmer ornament.
          </p>
        </Section>

        <Section id="versions">
          <div className={TABLE_WRAP} tabIndex={0} role="region" aria-label="Version details">
            <table className={TABLE}>
              <tbody>
                <tr>
                  <th scope="row" className={TH}>
                    Library
                  </th>
                  <td className={TD}>
                    <code>kbach-khmer</code> {LIBRARY_VERSION} (unpublished)
                  </td>
                </tr>
                <tr>
                  <th scope="row" className={TH}>
                    Asset schema
                  </th>
                  <td className={TD}>Version {BORDER_SCHEMA_VERSION}</td>
                </tr>
                <tr>
                  <th scope="row" className={TH}>
                    Node.js
                  </th>
                  <td className={TD}>22.12 or later</td>
                </tr>
                <tr>
                  <th scope="row" className={TH}>
                    Module format
                  </th>
                  <td className={TD}>ESM with TypeScript declarations</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </div>
  );
}
