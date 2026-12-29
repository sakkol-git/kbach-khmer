import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { CodeTabs } from "../../../components/CodeTabs";
import { LiveExample } from "../../../components/LiveExample";
import { javascriptSnippet, reactSnippet, vueSnippet } from "../../../lib/snippets";
import { liveSamples, studyEntry } from "../../../lib/study-entries";
import { DocsPage, Section, code, docsMetadata, linkTo } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("borders");

export default function DocsBorders() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.borders");
  const first = studyEntry("kbach-angkor-border");
  if (first?.kind !== "border") throw new Error("Missing border");
  const samples = liveSamples("snail-shell-border", "kbach-angkor-border", "young-naga-border");
  const settings = { color: first.asset.color.default, motifSize: first.asset.motifSize.default };
  return (
    <DocsPage title={nav("borders")} lead={t("lead")}>
      <Section id="size">
        <p>{t.rich("size", { code })}</p>
        <LiveExample
          title="border.js"
          samples={samples}
          assign="border"
          code={`renderBorder(snailShellBorder, {\n  color: "#2f4b7c",\n  motifSize: 48,\n})`}
        />
        <p>{t.rich("whole", { code })}</p>
      </Section>

      <Section id="place">
        <p>{t.rich("place", { link: linkTo(`/assets/${first.id}`) })}</p>
        <CodeTabs
          label={t("frameworks")}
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
        <p className="text-fg-muted">{t.rich("examples", { code })}</p>
      </Section>

      <Section id="export">
        <p>{t.rich("export", { code })}</p>
        <LiveExample
          title="export.js"
          samples={samples}
          assign="file"
          code={`exportBorderSvg(kbachAngkorBorder, {\n  color: "#8b5e34",\n  width: 480,\n  motifSize: 96,\n})`}
          after={`file.svg;      // the SVG document\nfile.fileName; // a name with the asset, revision and size`}
        />
      </Section>
    </DocsPage>
  );
}
