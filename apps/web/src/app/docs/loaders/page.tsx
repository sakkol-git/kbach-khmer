import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { renderLoader } from "kbach-khmer";
import { ClientMessages } from "../../../components/ClientMessages";
import { CodeBlock } from "../../../components/CodeBlock";
import { LiveExample } from "../../../components/LiveExample";
import { NOTICE, cx } from "../../../components/ui";
import { DEFAULT_COLOR } from "../../../lib/artwork";
import { LOADERS, loaderSamples, type Loader } from "../../../lib/loaders";
import { DocsPage, Section, code, docsMetadata, linkTo } from "../parts";
import { LoaderGallery, type GalleryLoader } from "./LoaderGallery";
import { ProgressDemo } from "./ProgressDemo";

export const generateMetadata = (): Promise<Metadata> => docsMetadata("loaders");

const PROGRESS = `import { renderLoader } from "kbach-khmer";
import { nagaLoader } from "kbach-khmer/loaders/naga-loader";

// In your HTML: <div class="progress"></div>
function showProgress(value) {
  document.querySelector(".progress").innerHTML =
    renderLoader(nagaLoader, { size: 320, value, label: "Uploading" }).svg;
}

showProgress(40);`;

/** Width in the gallery: about the same visual size for a round loader and a long one. */
function gallerySize({ asset: { area } }: Loader): number {
  const ratio = area.width / area.height;
  return ratio > 4 ? 480 : ratio > 1.05 ? 160 : 104;
}

function galleryLoader(loader: Loader): GalleryLoader {
  const { record, asset } = loader;
  const { exportName, importPath } = record;
  return {
    id: record.id,
    name: record.nameEn,
    code: `import { renderLoader } from "kbach-khmer";
import { ${exportName} } from "${importPath}";

const loader = renderLoader(${exportName}, { color: "${DEFAULT_COLOR}", label: "Loading" });
// In your HTML: <div class="loader"></div>
document.querySelector(".loader").innerHTML = loader.svg;`,
    svg: renderLoader(asset, { size: gallerySize(loader), color: DEFAULT_COLOR }).svg,
    wide: asset.area.width > asset.area.height * 4,
    progress: record.progress,
  };
}

export default function DocsLoaders() {
  const nav = useTranslations("docsNav.page");
  const t = useTranslations("docs.loaders");
  return (
    <DocsPage title={nav("loaders")} lead={t("lead")}>
      <div className={cx(NOTICE, "mb-8")} role="note">
        <strong>{t("notReviewed")}</strong>
        <span>{t("notReviewedText")}</span>
        <span>{t("version")}</span>
      </div>

      <Section id="gallery">
        {/* The color names are in the catalog's messages. */}
        <ClientMessages also={["docsNav", "catalog"]}>
          <LoaderGallery loaders={LOADERS.map(galleryLoader)} />
        </ClientMessages>
      </Section>

      <Section id="waiting">
        <p>{t.rich("waiting", { code })}</p>
        <LiveExample
          title="loader.js"
          samples={loaderSamples("petal-ring-loader", "krama-loader", "lotus-bloom-loader")}
          assign="loader"
          code={`renderLoader(petalRingLoader, {\n  color: "#326453",\n  size: 96,\n  duration: 1800,\n})`}
          after={`// In your HTML: <div class="loader"></div>\ndocument.querySelector(".loader").innerHTML = loader.svg;`}
        />
        <p>{t.rich("file", { code })}</p>
      </Section>

      <Section id="progress">
        <p>{t.rich("progress", { code })}</p>
        <ProgressDemo samples={loaderSamples("petal-ring-loader", "naga-loader")} />
        <CodeBlock code={PROGRESS} title="progress.js" label={t("progressLabel")} />
        <p>{t.rich("label", { code, link: linkTo("/docs/accessibility#loaders") })}</p>
      </Section>
    </DocsPage>
  );
}
