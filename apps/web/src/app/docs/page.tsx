import type { Metadata } from "next";
import Link from "next/link";
import { BORDER_SCHEMA_VERSION } from "kbach-khmer";
import { CodeBlock } from "../../components/CodeBlock";
import { LiveExample } from "../../components/LiveExample";
import { NOTICE } from "../../components/ui";
import { LIBRARY_VERSION } from "../../lib/version";
import { DocsPage, Section } from "./parts";
import { APPLY_BORDER } from "./snippets";

export const metadata: Metadata = {
  title: "Documentation",
  description: "Install and use the Kbach Khmer library (pre-release).",
};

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

export default function DocsStart() {
  return (
    <DocsPage
      title="Documentation"
      lead="Put a border or icon on your page in a few minutes. The examples here run as you edit them."
      facts={FACTS}
    >
      <Section id="install" title="Install">
        <p>
          The package is not on npm yet, so build it from this repository and install the file. You
          need Node.js 22.12 or later.
        </p>
        <CodeBlock code={INSTALL} title="Terminal" label="install commands" />
        <p className="text-fg-muted">
          The package is ESM-only, ships TypeScript declarations and has no runtime dependencies.
        </p>
      </Section>

      <Section id="quick-start" title="First border">
        <p>
          <code>renderBorder</code> draws one repeat of a border and returns the CSS that repeats
          it. Try <code>devGeometricBorder</code>, another color, or <code>motifSize: 96</code>.
        </p>
        <LiveExample
          title="main.js"
          assign="border"
          code={`renderBorder(devCurvedBorder, {\n  color: "#a3312a",\n  motifSize: 72,\n})`}
          after={APPLY_BORDER}
        />
        <p>
          The library never touches your page by itself, so you apply the values. Next:{" "}
          <Link href="/docs/borders">more about borders</Link> or{" "}
          <Link href="/docs/icons">icons</Link>.
        </p>
      </Section>

      <Section id="status" title="What is ready">
        <div className={NOTICE} role="note">
          <strong>Pre-release</strong>
          <span>
            The package is not published to npm, and its name is provisional. No reviewed Khmer
            artwork is included yet. Licensing for code and artwork has not been decided.
          </span>
        </div>
        <p>
          The rendering engine, asset contract and this website work. The package contains
          development samples only, so you can build and test before reviewed artwork arrives.
          Assets published through the local submission workflow appear in the catalog, but are not
          part of the package and are not culturally reviewed.
        </p>
      </Section>
    </DocsPage>
  );
}
