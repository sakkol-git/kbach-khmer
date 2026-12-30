import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { Link } from "../../../components/Link";
import type { ReactNode } from "react";
import { BORDER_SCHEMA_VERSION, TECHNICAL_LIMITS } from "kbach-khmer";
import { CodeBlock } from "../../../components/CodeBlock";
import { entryRepeat, inheritedMask, TILE_EDGE, wallImages } from "../../../lib/artwork";
import { STUDIES } from "../../../lib/studies";
import { studyEntries } from "../../../lib/study-entries";
import { NOTICE } from "../../../components/ui";
import { LIBRARY_VERSION } from "../../../lib/version";
import { DocsPage, Section, Table, code, docsMetadata, linkTo } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("reference");

/** Studies shown beside their import paths. */
const EXAMPLES = ["kbach-angkor-border", "young-naga-border", "romduol", "angkor-wat"];

type TypeName = "string" | "number" | "array" | "object";

/** The JavaScript type of an option or field. */
function Type({ name }: { readonly name: TypeName }) {
  return (
    <span
      translate="no"
      className="inline-block rounded-control bg-fill px-2 py-0.5 font-mono text-caption text-fg"
    >
      {name}
    </span>
  );
}

/** The fields of a border. Shapes are written as in code. */
const ASSET_FIELDS = [
  ["id", "string"],
  ["revision", "string"],
  ["label", "string"],
  ["repeatUnit", "object", "{ width, height }"],
  ["shapes", "array"],
  ["color", "object", "{ default }"],
  ["motifSize", "object", "{ default, min, max }"],
  ["provenance", "object"],
] as const satisfies readonly (readonly [string, TypeName, string?])[];

const REVIEW_SHAPE = "{ status: not-reviewed | approved }";

const ERROR_CODES = [
  "INVALID_OPTION",
  "EXPORT_TOO_LARGE",
  "UNKNOWN_OPTION",
  "INVALID_ASSET",
  "UNSUPPORTED_SCHEMA_VERSION",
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

export default function DocsReference() {
  const nav = useTranslations("docsNav");
  const t = useTranslations("docs.reference");
  const fact = useTranslations("docs.fact");
  const docs = useTranslations("docs");
  const optionColumns = [t("column.option"), t("column.type"), t("column.rule")];
  const pixels = (value: number, unit = "px") => `${value} ${unit}`;
  const limits: readonly (readonly ReactNode[])[] = [
    [
      t("limit.motif"),
      `${TECHNICAL_LIMITS.minMotifSize}–${pixels(TECHNICAL_LIMITS.maxMotifSize, "CSS px")}`,
    ],
    [t("limit.svg"), t("upTo", { value: pixels(TECHNICAL_LIMITS.maxExportDimension) })],
    [t("limit.png"), t("upToSide", { value: pixels(4096) })],
    [t("limit.shapes"), TECHNICAL_LIMITS.maxShapes],
    [t("limit.points"), TECHNICAL_LIMITS.maxPolygonPoints],
    [t("limit.contours"), TECHNICAL_LIMITS.maxOutlineContours],
    [t("limit.segments"), TECHNICAL_LIMITS.maxOutlineSegments],
    [t("limit.file"), t("upTo", { value: `${TECHNICAL_LIMITS.maxExportBytes / 1_000_000} MB` })],
    [t("limit.unit"), t("units", { count: TECHNICAL_LIMITS.maxRepeatUnitDimension })],
    [t("limit.identifier"), t("characters", { count: TECHNICAL_LIMITS.maxIdentifierLength })],
  ];
  return (
    <DocsPage title={nav("page.reference")} lead={t("lead", { version: LIBRARY_VERSION })}>
      <Section id="render-border" title="renderBorder">
        <p>{t.rich("renderBorder", { code })}</p>
        <Table
          label={t("optionsOf", { name: "renderBorder" })}
          columns={optionColumns}
          rows={[
            [
              <code translate="no" key="n">
                color
              </code>,
              <Type key="t" name="string" />,
              t.rich("borderColor", { code }),
            ],
            [
              <code translate="no" key="n">
                motifSize
              </code>,
              <Type key="t" name="number" />,
              t("motifSize"),
            ],
          ]}
        />
        <p>{t.rich("renderBorderReturns", { code })}</p>
      </Section>

      <Section id="export-border-svg" title="exportBorderSvg">
        <p>{t.rich("exportBorder", { code })}</p>
        <p>{t.rich("exportBorderReturns", { code })}</p>
      </Section>

      <Section id="render-pattern" title="renderPattern">
        <p className={NOTICE}>{docs("patterns.version")}</p>
        <p>{t.rich("renderPattern", { code, link: linkTo("/docs/patterns") })}</p>
        <p>{t.rich("renderPatternReturns", { code })}</p>
      </Section>

      <Section id="export-pattern-svg" title="exportPatternSvg">
        <p className={NOTICE}>{docs("patterns.version")}</p>
        <p>{t.rich("exportPattern", { code })}</p>
        <p>{t.rich("exportPatternReturns", { code })}</p>
      </Section>

      <Section id="render-icon" title="renderIcon">
        <p>{t.rich("renderIcon", { code })}</p>
        <Table
          label={t("optionsOf", { name: "renderIcon" })}
          columns={optionColumns}
          rows={[
            [
              <code translate="no" key="n">
                color
              </code>,
              <Type key="t" name="string" />,
              t.rich("iconColor", { code }),
            ],
            [
              <code translate="no" key="n">
                size
              </code>,
              <Type key="t" name="number" />,
              t("iconSize"),
            ],
          ]}
        />
        <p>{t.rich("renderIconReturns", { code })}</p>
      </Section>

      <Section id="render-loader" title="renderLoader">
        <p className={NOTICE}>{docs("loaders.version")}</p>
        <p>{t.rich("renderLoader", { code, link: linkTo("/docs/loaders") })}</p>
        <Table
          label={t("optionsOf", { name: "renderLoader" })}
          columns={optionColumns}
          rows={[
            [
              <code translate="no" key="n">
                color
              </code>,
              <Type key="t" name="string" />,
              t.rich("loaderColor", { code }),
            ],
            [
              <code translate="no" key="n">
                size
              </code>,
              <Type key="t" name="number" />,
              t("loaderSize"),
            ],
            [
              <code translate="no" key="n">
                duration
              </code>,
              <Type key="t" name="number" />,
              t("loaderDuration"),
            ],
            [
              <code translate="no" key="n">
                value
              </code>,
              <Type key="t" name="number" />,
              t("loaderValue"),
            ],
            [
              <code translate="no" key="n">
                label
              </code>,
              <Type key="t" name="string" />,
              t.rich("loaderLabel", { code }),
            ],
          ]}
        />
        <p>{t.rich("renderLoaderReturns", { code })}</p>
      </Section>

      <Section id="other-exports">
        <ul>
          <li>{t.rich("validate", { code })}</li>
          <li>{t.rich("isHex", { code })}</li>
          <li>{t.rich("schema", { code, version: BORDER_SCHEMA_VERSION })}</li>
          <li>{t.rich("limitsBelow", { code })}</li>
        </ul>
      </Section>

      <Section id="technical-limits">
        <p className="text-fg-muted">{t("limitsText")}</p>
        <Table
          label={nav("section.technical-limits")}
          columns={[t("column.limit"), t("column.value")]}
          rows={limits}
        />
      </Section>

      <Section id="errors">
        <p>{t.rich("errorsText", { code })}</p>
        <Table
          label={t("errorCodes")}
          columns={[t("column.code"), t("column.when")]}
          rows={ERROR_CODES.map((name) => [
            <code translate="no" key="c">
              {name}
            </code>,
            t.rich(`error.${name}`, { code, version: BORDER_SCHEMA_VERSION }),
          ])}
        />
        <CodeBlock code={ERRORS} title="errors.js" label={t("errorsLabel")} />
      </Section>

      <Section id="asset-contract">
        <p>{t.rich("contract", { code, version: BORDER_SCHEMA_VERSION })}</p>
        <Table
          label={t("fields")}
          columns={[t("column.field"), t("column.type"), t("column.meaning")]}
          rows={[
            ...ASSET_FIELDS.map(([field, type, shape = ""]) => [
              <code translate="no" key="f">
                {field}
              </code>,
              <Type key="t" name={type} />,
              t(`field.${field}`, { shape }),
            ]),
            [
              <code translate="no" key="f">
                review
              </code>,
              <Type key="t" name="object" />,
              REVIEW_SHAPE,
            ],
          ]}
        />
        <p className="text-fg-muted">{t("contractNote")}</p>
      </Section>

      <Section id="artwork">
        <p>{t.rich("studies", { count: STUDIES.length, link: linkTo("/docs/studies") })}</p>
        <ul className="docs-artwork">
          {studyEntries(EXAMPLES).map((entry) => (
            <li key={entry.id} style={wallImages(entry)}>
              <span
                aria-hidden="true"
                className={entry.kind === "icon" ? "size-control" : "h-12"}
                style={{ ...inheritedMask(entryRepeat(entry)), ...TILE_EDGE }}
              />
              <Link href={`/docs/studies/${entry.id}`} lang="en" className="font-medium">
                {entry.nameEn}
              </Link>
              <code translate="no">{entry.importPath}</code>
            </li>
          ))}
        </ul>
        <p>
          {t.rich("reviewed", {
            path: () => <code translate="no">{"kbach-khmer/assets/<asset-id>"}</code>,
          })}
        </p>
      </Section>

      <Section id="versions">
        <Table
          label={t("versionDetails")}
          columns={[t("column.part"), t("column.version")]}
          rows={[
            [t("library"), t("libraryValue", { version: LIBRARY_VERSION })],
            [fact("schema"), fact("schemaValue", { version: BORDER_SCHEMA_VERSION })],
            ["Node.js", fact("nodeValue")],
            [t("moduleFormat"), t("moduleValue")],
          ]}
        />
      </Section>
    </DocsPage>
  );
}
