import type { Metadata } from "next";
import Link from "next/link";
import { CodeTabs } from "../../../components/CodeTabs";
import { LiveExample } from "../../../components/LiveExample";
import { findEntry, hasPackageExport } from "../../../lib/catalog";
import { javascriptSnippet, reactSnippet, vueSnippet } from "../../../lib/snippets";
import { DocsPage, Section } from "../parts";

export const metadata: Metadata = {
  title: "Borders",
  description: "Color, size, place and export a repeating border.",
};

export default function DocsBorders() {
  const first = findEntry("dev-curved-border");
  if (first?.kind !== "border" || !hasPackageExport(first)) throw new Error("Missing border");
  const settings = { color: first.asset.color.default, motifSize: first.asset.motifSize.default };
  return (
    <DocsPage
      title="Borders"
      lead="A border is one small drawing, repeated along a line. You choose its color and the width of one repeat."
    >
      <Section id="size" title="Color and size">
        <p>
          <code>color</code> is a <code>#RRGGBB</code> value. <code>motifSize</code> is the width of
          one repeat in pixels, and the height follows. Each border has its own smallest and largest
          size.
        </p>
        <LiveExample
          title="border.js"
          assign="border"
          code={`renderBorder(devSteppedBorder, {\n  color: "#2f4b7c",\n  motifSize: 48,\n})`}
        />
        <p>
          For a line that ends in whole repeats, make the box a multiple of <code>motifSize</code>.
        </p>
      </Section>

      <Section id="place" title="Place it on a page">
        <p>
          The result is plain CSS, so it works with any framework. The{" "}
          <Link href={`/assets/${first.id}`}>asset page</Link> writes this code for any piece, in
          the color and size you choose.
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

      <Section id="export" title="Save it as a file">
        <p>
          <code>exportBorderSvg</code> returns a complete SVG document with exact pixel dimensions,
          for print, slides or a design tool.
        </p>
        <LiveExample
          title="export.js"
          assign="file"
          code={`exportBorderSvg(devGeometricBorder, {\n  color: "#8b5e34",\n  width: 480,\n  height: 32,\n  motifSize: 96,\n})`}
          after={`file.svg;      // the SVG document\nfile.fileName; // a name with the asset, revision and size`}
        />
      </Section>
    </DocsPage>
  );
}
