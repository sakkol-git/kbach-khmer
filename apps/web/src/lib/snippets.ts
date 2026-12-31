/**
 * Code shown in the playground. Generated from the same settings the preview
 * uses, so a developer copies exactly what they see.
 */
import type { BorderRender, PatternRender } from "kbach-khmer";
import type { Exported, IconEntry, LoaderEntry } from "./catalog";

export const INSTALL_COMMAND = "npm install kbach-khmer";

/**
 * A border and a pattern are placed the same way, as a CSS background. A
 * border is an element of its own with a height. A pattern lies behind the
 * content of an element, so it sets no height and hides nothing.
 */
type Repeating = "border" | "pattern";

/** What a snippet needs of a piece in the package. */
interface Importable {
  readonly kind: Repeating;
  readonly importPath: string;
  readonly exportName: string;
}

const NAMES = {
  border: { render: "renderBorder", load: "loadBorder" },
  pattern: { render: "renderPattern", load: "loadPattern" },
} as const;

const backgroundFields = (kind: Repeating): readonly string[] => [
  "backgroundImage",
  "backgroundRepeat",
  "backgroundSize",
  "backgroundPosition",
  ...(kind === "border" ? ["height"] : []),
];

/** The fields of a style object, one per line. */
const styleObject = (kind: Repeating, indent: string): string =>
  backgroundFields(kind)
    .map((field) => `${indent}${field}: ${kind}.${field},`)
    .join("\n");

/**
 * The element that the CSS and the JavaScript look for. Without it the copied code draws nothing.
 * A pattern needs room around its content to be seen, and a plain ground under text.
 */
const repeatElement = (kind: Repeating): string =>
  kind === "border"
    ? ' <div class="page-border" aria-hidden="true"></div>'
    : `
   <div class="page-pattern" style="padding: 48px">
     <p style="background: white; color: black">Your content</p>
   </div>`;

/** The lines that put a rendered border or pattern on a page. */
export function applyLines(kind: Repeating): string {
  return [
    `// In your HTML:${repeatElement(kind).replaceAll("\n  ", "\n//")}`,
    `const element = document.querySelector(".page-${kind}");`,
    ...backgroundFields(kind).map((field) => `element.style.${field} = ${kind}.${field};`),
  ].join("\n");
}

export interface SnippetSettings {
  readonly color: string;
  readonly motifSize: number;
}

const options = ({ color, motifSize }: SnippetSettings) =>
  `{ color: "${color}", motifSize: ${motifSize} }`;

function drawLines(kind: Repeating, name: string, settings: SnippetSettings): string {
  return `const ${kind} = ${NAMES[kind].render}(${name}, {
  color: "${settings.color}",
  motifSize: ${settings.motifSize},
});

${applyLines(kind)}
`;
}

export function javascriptSnippet(entry: Importable, settings: SnippetSettings): string {
  return `import { ${NAMES[entry.kind].render} } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

${drawLines(entry.kind, entry.exportName, settings)}`;
}

/** A Vue template: a border of its own, or an element with content on a pattern. */
function vueTemplate(kind: Repeating, loads: boolean): string {
  const fields = styleObject(kind, "      ");
  return kind === "border"
    ? `<template>
  <div${loads ? '\n    v-if="border"' : ""}
    aria-hidden="true"
    :style="{
${fields}
    }"
  ></div>
</template>
`
    : `<template>
  <div
    :style="${loads ? "pattern && " : ""}{
${fields}
    }"
  >
    <slot />
  </div>
</template>
`;
}

export function vueSnippet(entry: Importable, settings: SnippetSettings): string {
  const { kind, exportName } = entry;
  const { render } = NAMES[kind];
  return `<script setup>
import { computed } from "vue";
import { ${render} } from "kbach-khmer";
import { ${exportName} } from "${entry.importPath}";

const ${kind} = computed(() =>
  ${render}(${exportName}, ${options(settings)}),
);
</script>

${vueTemplate(kind, false)}${kind === "pattern" ? VUE_USE : ""}`;
}

/** How to use the Vue component of a pattern. A border's component takes nothing. */
const VUE_USE = `
<!-- Use it on a page:
<PagePattern>
  <div style="padding: 48px">
    <p style="background: white; color: black">Your content</p>
  </div>
</PagePattern> -->
`;

const REACT_USE = `
// Use it on a page:
// <PagePattern>
//   <div style={{ padding: 48 }}>
//     <p style={{ background: "white", color: "black" }}>Your content</p>
//   </div>
// </PagePattern>
`;

/** The start of a React component. Its code is JavaScript, where a type is an error. */
const reactComponent = (kind: Repeating) =>
  kind === "border"
    ? "export function PageBorder() {"
    : `// In TypeScript: ({ children }: { children: React.ReactNode })
export function PagePattern({ children }) {`;

/** What a React component returns. */
function reactElement(kind: Repeating): string {
  if (kind === "border") {
    return `  return (
    <div
      aria-hidden="true"
      style={{
${styleObject(kind, "        ")}
      }}
    />
  );`;
  }
  return `  return (
    <div
      style={{
${styleObject(kind, "        ")}
      }}
    >
      {children}
    </div>
  );`;
}

export function reactSnippet(entry: Importable, settings: SnippetSettings): string {
  const { kind, exportName } = entry;
  const { render } = NAMES[kind];
  return `import { useMemo } from "react";
import { ${render} } from "kbach-khmer";
import { ${exportName} } from "${entry.importPath}";

${reactComponent(kind)}
  const ${kind} = useMemo(
    () => ${render}(${exportName}, ${options(settings)}),
    [],
  );
${reactElement(kind)}
}
${kind === "pattern" ? REACT_USE : ""}`;
}

/** A CSS rule that reproduces the preview without JavaScript. */
export function cssSnippet(render: BorderRender | PatternRender): string {
  const declarations = render.cssText
    .split(/;\s*/)
    .filter(Boolean)
    .map((declaration) => `  ${declaration};`)
    .join("\n");
  const kind: Repeating = "height" in render ? "border" : "pattern";
  return `/* ${render.assetId} @ ${render.revision}, color ${render.color}, motif size ${render.motifSize}px */
/* In your HTML:${repeatElement(kind)} */
.page-${kind} {
${declarations}
}
`;
}

/**
 * CSS for a border in the color of the text around it: the drawing cuts its
 * shape out of the text color. Not for a pattern, whose element has content
 * that would be cut too.
 */
export function textColorBorderCss(render: BorderRender): string {
  return `/* ${render.assetId} @ ${render.revision}, in the text color, motif size ${render.motifSize}px */
/* In your HTML:${repeatElement("border")} */
.page-border {
  background-color: currentColor;
  mask: ${render.backgroundImage} ${render.backgroundRepeat} ${render.backgroundPosition} / ${render.backgroundSize};
  height: ${render.height};
  forced-color-adjust: none; /* keeps it visible in high contrast */
}
`;
}

export interface IconSnippetSettings {
  readonly size: number;
  readonly color: string;
}

/** Where the icon goes: decorative, or in a control with its own name. */
function iconUsage(entry: IconEntry): string {
  const action = entry.exampleAction;
  return action === null
    ? `// Decorative: the SVG is marked aria-hidden="true" by default.
// In your HTML: <span class="icon-slot"></span>
document.querySelector(".icon-slot").innerHTML = svg;`
    : `// Inside a control with its own name, keep the default aria-hidden="true".
// In your HTML: <button type="button" class="${action.toLowerCase().replaceAll(" ", "-")}"></button>
const button = document.querySelector("button.${action.toLowerCase().replaceAll(" ", "-")}");
button.setAttribute("aria-label", "${action}");
button.innerHTML = svg;`;
}

/** JavaScript for an icon, with the size and color shown in the playground. */
export function iconJavascriptSnippet(
  entry: Exported<IconEntry>,
  settings: IconSnippetSettings,
): string {
  return `import { renderIcon } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

const { svg } = renderIcon(${entry.exportName}, { size: ${settings.size}, color: "${settings.color}" });

${iconUsage(entry)}
`;
}

/** The lines that draw an icon of the package, the same in React and Vue. */
function drawIcon(entry: Exported<IconEntry>, { size, color }: IconSnippetSettings): string {
  const note =
    entry.exampleAction === null
      ? "// Decorative, so it is hidden from screen readers."
      : "// Hidden from screen readers. Alone in a button, give the button an aria-label.";
  return `import { renderIcon } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

${note}
const { svg } = renderIcon(${entry.exportName}, { size: ${size}, color: "${color}" });`;
}

export function iconVueSnippet(entry: Exported<IconEntry>, settings: IconSnippetSettings): string {
  return `<script setup>
${drawIcon(entry, settings)}
</script>

<template>
  <span v-html="svg"></span>
</template>
`;
}

export function iconReactSnippet(
  entry: Exported<IconEntry>,
  settings: IconSnippetSettings,
): string {
  return `${drawIcon(entry, settings)}

export function Icon() {
  return <span dangerouslySetInnerHTML={{ __html: svg }} />;
}
`;
}

/**
 * HTML showing the common accessible uses of an icon: decorative next to
 * visible text (hidden from assistive technology) and, for a functional icon,
 * alone in a button that carries the accessible name. `svg` is the exact
 * markup the page exports.
 */
export function iconAccessibilitySnippet(entry: IconEntry, svg: string): string {
  const action = entry.exampleAction ?? "Action name";
  const alone =
    entry.exampleAction === null
      ? `<!-- This icon is decorative.
     For an icon-only button, use a functional icon. -->`
      : `<!-- Icon-only button: its label is the name, the icon is hidden. -->
<button type="button" aria-label="${action}">
  ${svg}
</button>`;
  return `<!-- Decorative: the text gives the meaning, the icon is hidden. -->
<a href="#">
  ${svg}
  ${action}
</a>

${alone}
`;
}

/** An icon or loader in the color of the text around it, so it follows links, buttons, hover and dark pages. */
export function textColorSvg({ svg, color }: { readonly svg: string; readonly color: string }) {
  return svg.replaceAll(`fill="${color}"`, 'fill="currentColor"');
}

/**
 * Code for a published piece the package does not contain: load its data from
 * the catalog server, which any website may read, and draw it with the npm
 * package.
 */
function loadAsset(assetUrl: string, indent = ""): string {
  return `const response = await fetch("${assetUrl}");
if (!response.ok) throw new Error(\`The catalog answered HTTP \${response.status}\`);
const { asset } = await response.json();`.replace(/^/gm, indent);
}

/** Browser code that draws a published border or pattern. */
export function serverRepeatSnippet(
  kind: Repeating,
  assetUrl: string,
  settings: SnippetSettings,
): string {
  return `import { ${NAMES[kind].render} } from "kbach-khmer";

${loadAsset(assetUrl)}

${drawLines(kind, "asset", settings)}`;
}

/** Vue component that loads and draws a published border or pattern. */
export function serverRepeatVueSnippet(
  kind: Repeating,
  assetUrl: string,
  settings: SnippetSettings,
): string {
  const { render } = NAMES[kind];
  return `<script setup>
import { onMounted, ref } from "vue";
import { ${render} } from "kbach-khmer";

const ${kind} = ref(null);

onMounted(async () => {
${loadAsset(assetUrl, "  ")}
  ${kind}.value = ${render}(asset, ${options(settings)});
});
</script>

${vueTemplate(kind, true)}${kind === "pattern" ? VUE_USE : ""}`;
}

/**
 * React component that loads and draws a published border or pattern. Its state
 * starts as an empty style, not null, so TypeScript finds every type by itself.
 */
export function serverRepeatReactSnippet(
  kind: Repeating,
  assetUrl: string,
  settings: SnippetSettings,
): string {
  const { render, load } = NAMES[kind];
  return `"use client"; // Next.js needs this line, other setups ignore it.

import { useEffect, useState } from "react";
import { ${render} } from "kbach-khmer";

async function ${load}() {
${loadAsset(assetUrl, "  ")}
  const ${kind} = ${render}(asset, ${options(settings)});
  return {
${styleObject(kind, "    ")}
  };
}

${reactComponent(kind)}
  const [style, setStyle] = useState({});
  useEffect(() => {
    ${load}().then(setStyle, console.error);
  }, []);
  return ${
    kind === "border"
      ? '<div aria-hidden="true" style={style} />'
      : "<div style={style}>{children}</div>"
  };
}
${kind === "pattern" ? REACT_USE : ""}`;
}

/** Browser code that draws a published icon. */
export function serverIconSnippet(
  assetUrl: string,
  entry: IconEntry,
  settings: IconSnippetSettings,
): string {
  return `import { renderIcon } from "kbach-khmer";

${loadAsset(assetUrl)}

const { svg } = renderIcon(asset, { size: ${settings.size}, color: "${settings.color}" });

${iconUsage(entry)}
`;
}

export interface LoaderSnippetSettings {
  readonly size: number;
  readonly color: string;
  readonly duration: number;
  /** Progress from 0 to 100, or `undefined` for an endless loader. */
  readonly value: number | undefined;
}

/** Draws a loader into the page. “Loading” is its name for screen readers. */
function drawLoader(name: string, { size, color, duration, value }: LoaderSnippetSettings): string {
  return `const { svg } = renderLoader(${name}, {
  size: ${size},
  color: "${color}",
  ${value === undefined ? `duration: ${duration}` : `value: ${value}`},
  label: "Loading",
});

// In your HTML: <div class="loader"></div>
document.querySelector(".loader").innerHTML = svg;`;
}

/** JavaScript for a loader, with the settings of the playground. */
export function loaderJavascriptSnippet(
  entry: Exported<LoaderEntry>,
  settings: LoaderSnippetSettings,
): string {
  return `import { renderLoader } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

${drawLoader(entry.exportName, settings)}
`;
}

/** Browser code that draws a published loader. */
export function serverLoaderSnippet(assetUrl: string, settings: LoaderSnippetSettings): string {
  return `import { renderLoader } from "kbach-khmer";

${loadAsset(assetUrl)}

${drawLoader("asset", settings)}
`;
}

/** A saved SVG file beside a visible text. The browser moves it without a script. */
export function loaderHtmlSnippet(fileName: string, size: number, height: number): string {
  return `<p role="status">
  <img src="${fileName}" width="${size}" height="${Math.round(height)}" alt="">
  Loading…
</p>
`;
}

/** Node.js script that saves a published border or pattern as CSS, so a site needs no catalog server. */
export function saveRepeatSnippet(
  kind: Repeating,
  assetUrl: string,
  settings: SnippetSettings,
): string {
  const { render } = NAMES[kind];
  return `// Run with Node.js 22.12 or later: node ${kind}.mjs
import { writeFile } from "node:fs/promises";
import { ${render} } from "kbach-khmer";

${loadAsset(assetUrl)}

const ${kind} = ${render}(asset, ${options(settings)});

await writeFile("${kind}.css", \`.page-${kind} { \${${kind}.cssText} }\\n\`);
`;
}
