/** The documentation pages and their sections, for the contents rail. */
export const DOCS_PAGES = [
  {
    href: "/docs",
    title: "Start",
    sections: [
      { id: "install", title: "Install" },
      { id: "quick-start", title: "First border" },
      { id: "status", title: "What is ready" },
    ],
  },
  {
    href: "/docs/borders",
    title: "Borders",
    sections: [
      { id: "size", title: "Color and size" },
      { id: "place", title: "Place it on a page" },
      { id: "export", title: "Save it as a file" },
    ],
  },
  {
    href: "/docs/icons",
    title: "Icons",
    sections: [
      { id: "size", title: "Color and size" },
      { id: "place", title: "Place it on a page" },
    ],
  },
  {
    href: "/docs/khmer-text",
    title: "Khmer text",
    sections: [
      { id: "mark", title: "Mark the language" },
      { id: "spacing", title: "Never space the letters" },
      { id: "lines", title: "Give lines more room" },
      { id: "breaks", title: "Line breaks" },
    ],
  },
  {
    href: "/docs/accessibility",
    title: "Accessibility",
    sections: [
      { id: "borders", title: "Borders" },
      { id: "icons", title: "Icons" },
    ],
  },
  {
    href: "/docs/reference",
    title: "Reference",
    sections: [
      { id: "render-border", title: "renderBorder" },
      { id: "export-border-svg", title: "exportBorderSvg" },
      { id: "render-icon", title: "renderIcon" },
      { id: "other-exports", title: "Other exports" },
      { id: "technical-limits", title: "Technical limits" },
      { id: "errors", title: "Errors" },
      { id: "asset-contract", title: "Asset contract" },
      { id: "fixtures", title: "Development samples" },
      { id: "versions", title: "Versions" },
    ],
  },
] as const;
