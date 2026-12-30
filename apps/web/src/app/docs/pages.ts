import type { Messages } from "../../i18n/messages";

export type DocsPageKey = keyof Messages["docsNav"]["page"];
export type DocsSectionKey = keyof Messages["docsNav"]["section"];

/** A section with a title in the messages, or with a name that stays as it is written. */
export type DocsSection =
  | { readonly id: DocsSectionKey; readonly name?: undefined }
  | { readonly id: string; readonly name: string };

interface DocsPageEntry {
  readonly href: string;
  readonly key: DocsPageKey;
  readonly sections: readonly DocsSection[];
}

/**
 * The documentation pages and their sections, for the contents rail. Titles
 * are in `docsNav`. The names of ornament families and functions are not text
 * to translate.
 */
export const DOCS_PAGES: readonly DocsPageEntry[] = [
  {
    href: "/docs",
    key: "start",
    sections: [{ id: "install" }, { id: "quick-start" }, { id: "catalog" }, { id: "status" }],
  },
  {
    href: "/docs/borders",
    key: "borders",
    sections: [{ id: "size" }, { id: "place" }, { id: "export" }],
  },
  {
    href: "/docs/patterns",
    key: "patterns",
    sections: [{ id: "size" }, { id: "place" }, { id: "export" }],
  },
  {
    href: "/docs/icons",
    key: "icons",
    sections: [{ id: "size" }, { id: "place" }],
  },
  {
    href: "/docs/loaders",
    key: "loaders",
    sections: [{ id: "gallery" }, { id: "waiting" }, { id: "progress" }],
  },
  {
    href: "/docs/khmer-text",
    key: "khmerText",
    sections: [{ id: "mark" }, { id: "spacing" }, { id: "lines" }, { id: "breaks" }],
  },
  {
    href: "/docs/studies",
    key: "studies",
    sections: [
      { id: "phni-tes", name: "Phni Tes" },
      { id: "phni-phleung", name: "Phni Phleung" },
      { id: "kbach-angkor-shapes", name: "Kbach Angkor shapes" },
      { id: "flower-forms", name: "Flower forms" },
      { id: "naga-forms", name: "Naga forms" },
      { id: "mythical-figures", name: "Mythical figures" },
      { id: "leaf-forms", name: "Leaf forms" },
      { id: "phni-voa", name: "Phni Voa" },
      { id: "small-border-forms", name: "Small border forms" },
      { id: "weaving-patterns", name: "Weaving patterns" },
      { id: "phni-forms", name: "Phni forms" },
      { id: "silk-patterns", name: "Silk patterns" },
      { id: "craft-patterns", name: "Craft patterns" },
      { id: "roof-ornaments", name: "Roof ornaments" },
      { id: "fruit-forms", name: "Fruit forms" },
      { id: "animal-figures", name: "Animal figures" },
      { id: "pidan-motifs", name: "Pidan motifs" },
      { id: "temple-tops", name: "Temple tops" },
      { id: "national-symbols", name: "National symbols" },
      { id: "living-heritage", name: "Living heritage" },
      { id: "ceremony-objects", name: "Ceremony objects" },
      { id: "traditional-life", name: "Traditional life" },
    ],
  },
  {
    href: "/docs/accessibility",
    key: "accessibility",
    sections: [{ id: "borders" }, { id: "icons" }, { id: "loaders" }],
  },
  {
    href: "/docs/reference",
    key: "reference",
    sections: [
      { id: "render-border", name: "renderBorder" },
      { id: "export-border-svg", name: "exportBorderSvg" },
      { id: "render-pattern", name: "renderPattern" },
      { id: "export-pattern-svg", name: "exportPatternSvg" },
      { id: "render-icon", name: "renderIcon" },
      { id: "render-loader", name: "renderLoader" },
      { id: "other-exports" },
      { id: "technical-limits" },
      { id: "errors" },
      { id: "asset-contract" },
      { id: "artwork" },
      { id: "versions" },
    ],
  },
];
