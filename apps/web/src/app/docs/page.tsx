import type { Metadata } from "next";
import Link from "next/link";
import { BORDER_SCHEMA_VERSION } from "kbach-khmer";
import { CodeBlock } from "../../components/CodeBlock";
import { LiveExample } from "../../components/LiveExample";
import { NOTICE } from "../../components/ui";
import { LIBRARY_VERSION } from "../../lib/version";
import { DocsPage, Section } from "./parts";
import { APPLY_BORDER, INSTALL_COMMAND, serverBorderSnippet } from "../../lib/snippets";
import { publicAssetUrl } from "../../lib/api/public";
import { STUDIES } from "../../lib/studies";
import { liveSamples } from "../../lib/study-entries";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Install and use the Kbach Khmer library (pre-release).",
};

const FACTS = [
  ["Package", `kbach-khmer ${LIBRARY_VERSION}, on npm`],
  ["Asset schema", `Version ${BORDER_SCHEMA_VERSION}`],
  ["Node.js", "22.12 or later"],
  ["Modules", "ESM, with TypeScript types"],
] as const;

export default function DocsStart() {
  return (
    <DocsPage
      title="Documentation"
      lead="Put a border or icon on your page in a few minutes. The examples here run as you edit them."
      facts={FACTS}
    >
      <Section id="install" title="Install">
        <p>Install the package from npm. You need Node.js 22.12 or later.</p>
        <CodeBlock code={INSTALL_COMMAND} title="Terminal" label="install command" />
        <p className="text-fg-muted">
          The package is ESM-only, ships TypeScript declarations and has no runtime dependencies.
        </p>
      </Section>

      <Section id="quick-start" title="First border">
        <p>
          <code>renderBorder</code> draws one repeat of a border and returns the CSS that repeats
          it. Try <code>kbachAngkorBorder</code>, another color, or <code>motifSize: 96</code>.
        </p>
        <LiveExample
          title="main.js"
          assign="border"
          samples={liveSamples("young-naga-border", "kbach-angkor-border", "snail-shell-border")}
          code={`renderBorder(youngNagaBorder, {\n  color: "#a3312a",\n  motifSize: 72,\n})`}
          after={APPLY_BORDER}
        />
        <p>
          The library never touches your page by itself, so you apply the values. Next:{" "}
          <Link href="/docs/borders">more about borders</Link> or{" "}
          <Link href="/docs/icons">icons</Link>.
        </p>
      </Section>

      <Section id="catalog" title="Use a piece from the catalog">
        <p>
          The <Link href="/catalog">catalog</Link> comes live from our server. The server stores
          each drawing as data, and the package draws it. Any website may load the data. Each asset
          page fills in the address, color and size for you.
        </p>
        <CodeBlock
          code={serverBorderSnippet(publicAssetUrl("your-asset-id"), {
            color: "#8b5e34",
            motifSize: 96,
          })}
          title="main.js"
          label="catalog example"
        />
        <p className="text-fg-muted">
          This page then needs our server. To avoid that, use the Node.js script on the asset page,
          which saves the border as CSS. Check the reuse terms there first.
        </p>
      </Section>

      <Section id="status" title="What is ready">
        <div className={NOTICE} role="note">
          <strong>Pre-release</strong>
          <span>
            The package is an early version, and it includes no reviewed Khmer artwork. The library
            and its test shapes use the MIT License. The ornament studies do not: their reuse terms
            are not decided, so use them for demos and evaluation only.
          </span>
        </div>
        <p>
          The rendering engine, asset contract and this website work. The package contains
          {STUDIES.length} unreviewed <Link href="/docs/studies">ornament studies</Link> and a few
          geometric test shapes, so you can build and test before reviewed artwork arrives. Assets
          published through the submission workflow appear in the catalog after a cultural review,
          but are not part of the package.
        </p>
      </Section>
    </DocsPage>
  );
}
