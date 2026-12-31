import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { CodeTabs } from "../../../components/CodeTabs";
import { LiveExample } from "../../../components/LiveExample";
import { iconReactSnippet, iconVueSnippet } from "../../../lib/snippets";
import { liveSamples, studyEntry } from "../../../lib/study-entries";
import { DocsPage, Section, code, docsMetadata, linkTo } from "../parts";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("icons");

const BUTTON = `<!-- Beside text: the text gives the meaning, so the icon stays hidden. -->
<a href="/guide"><span class="icon"></span> Read the guide</a>

<!-- Alone: use a functional icon. The button carries the name. -->
<button type="button" aria-label="Read"><span class="icon"></span></button>`;

export default function DocsIcons() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.icons");
  const first = studyEntry("lotus-bud");
  if (first?.kind !== "icon") throw new Error("Missing icon");
  const settings = { color: first.asset.color.default, size: first.asset.size.default };
  return (
    <DocsPage title={nav("icons")} lead={t("lead")}>
      <Section id="size">
        <p>{t.rich("size", { code })}</p>
        <LiveExample
          title="icon.js"
          samples={liveSamples("lotus-bud", "hangsa", "bodhi-leaf")}
          assign="icon"
          code={`renderIcon(lotusBud, {\n  color: "#326453",\n  size: 96,\n})`}
          after={`// In your HTML: <span class="icon"></span>\ndocument.querySelector(".icon").innerHTML = icon.svg;`}
        />
      </Section>

      <Section id="place">
        <p>{t.rich("place", { code })}</p>
        <CodeTabs
          label={t("frameworks")}
          tabs={[
            { id: "html", label: "HTML", fileName: "index.html", code: BUTTON },
            {
              id: "vue",
              label: "Vue",
              fileName: "Icon.vue",
              code: iconVueSnippet(first, settings),
            },
            {
              id: "react",
              label: "React",
              fileName: "Icon.jsx",
              code: iconReactSnippet(first, settings),
            },
          ]}
        />
        <p>{t.rich("assetPage", { link: linkTo(`/assets/${first.id}`), code })}</p>
        <p>{t.rich("decoration", { link: linkTo("/docs/accessibility#icons") })}</p>
      </Section>
    </DocsPage>
  );
}
