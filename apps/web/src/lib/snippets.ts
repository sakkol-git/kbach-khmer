/**
 * Code shown in the playground. Generated from the same settings the preview
 * uses, so a developer copies exactly what they see.
 */
import type { BorderRender } from "kbach-khmer";
import type { BorderEntry, Exported, IconEntry, LoaderEntry } from "./catalog";

export const INSTALL_COMMAND = "npm install kbach-khmer";

/** The lines that put a rendered border on a page. */
export const APPLY_BORDER = `const element = document.querySelector(".page-border");
element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat;
element.style.backgroundSize = border.backgroundSize;
element.style.backgroundPosition = border.backgroundPosition;
element.style.height = border.height;
element.setAttribute("aria-hidden", "true"); // decorative`;

export interface SnippetSettings {
  readonly color: string;
  readonly motifSize: number;
}

export function javascriptSnippet(entry: Exported<BorderEntry>, settings: SnippetSettings): string {
  return `import { renderBorder } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

const border = renderBorder(${entry.exportName}, {
  color: "${settings.color}",
  motifSize: ${settings.motifSize},
});

${APPLY_BORDER}
`;
}

export function vueSnippet(entry: Exported<BorderEntry>, settings: SnippetSettings): string {
  return `<script setup>
import { computed } from "vue";
import { renderBorder } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

const border = computed(() =>
  renderBorder(${entry.exportName}, { color: "${settings.color}", motifSize: ${settings.motifSize} }),
);
</script>

<template>
  <div
    aria-hidden="true"
    :style="{
      backgroundImage: border.backgroundImage,
      backgroundRepeat: border.backgroundRepeat,
      backgroundSize: border.backgroundSize,
      backgroundPosition: border.backgroundPosition,
      height: border.height,
    }"
  ></div>
</template>
`;
}

export function reactSnippet(entry: Exported<BorderEntry>, settings: SnippetSettings): string {
  return `import { useMemo } from "react";
import { renderBorder } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

export function PageBorder() {
  const border = useMemo(
    () => renderBorder(${entry.exportName}, { color: "${settings.color}", motifSize: ${settings.motifSize} }),
    [],
  );
  return (
    <div
      aria-hidden="true"
      style={{
        backgroundImage: border.backgroundImage,
        backgroundRepeat: border.backgroundRepeat,
        backgroundSize: border.backgroundSize,
        backgroundPosition: border.backgroundPosition,
        height: border.height,
      }}
    />
  );
}
`;
}

/** A CSS rule that reproduces the preview without JavaScript. */
export function cssSnippet(render: BorderRender, selector = ".page-border"): string {
  const declarations = render.cssText
    .split(/;\s*/)
    .filter(Boolean)
    .map((declaration) => `  ${declaration};`)
    .join("\n");
  return `/* ${render.assetId} @ ${render.revision}, color ${render.color}, motif size ${render.motifSize}px */
${selector} {
${declarations}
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
document.querySelector(".icon-slot").innerHTML = svg;`
    : `// Inside a control with its own name, keep the default aria-hidden="true".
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

/**
 * HTML showing the two common accessible uses of an icon: decorative next to
 * visible text (hidden from assistive technology), and alone in a button that
 * carries the accessible name. `svg` is the exact markup the page exports.
 */
export function iconAccessibilitySnippet(entry: IconEntry, svg: string): string {
  const action = entry.exampleAction ?? "Action name";
  const note =
    entry.exampleAction === null
      ? `\n<!-- This icon is decorative. For an icon-only button, use a functional icon. -->`
      : "";
  return `<!-- Decorative: visible text gives the meaning, so the icon is hidden. -->
<a href="#">
  ${svg}
  ${action}
</a>
${note}
<!-- Icon-only button: the button has the accessible name; the icon stays hidden. -->
<button type="button" aria-label="${action}">
  ${svg}
</button>
`;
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

/** Browser code that draws a published border. */
export function serverBorderSnippet(assetUrl: string, settings: SnippetSettings): string {
  return `import { renderBorder } from "kbach-khmer";

${loadAsset(assetUrl)}

const border = renderBorder(asset, {
  color: "${settings.color}",
  motifSize: ${settings.motifSize},
});

${APPLY_BORDER}
`;
}

/** Vue component that loads and draws a published border. */
export function serverBorderVueSnippet(assetUrl: string, settings: SnippetSettings): string {
  return `<script setup>
import { onMounted, ref } from "vue";
import { renderBorder } from "kbach-khmer";

const border = ref(null);

onMounted(async () => {
${loadAsset(assetUrl, "  ")}
  border.value = renderBorder(asset, { color: "${settings.color}", motifSize: ${settings.motifSize} });
});
</script>

<template>
  <div
    v-if="border"
    aria-hidden="true"
    :style="{
      backgroundImage: border.backgroundImage,
      backgroundRepeat: border.backgroundRepeat,
      backgroundSize: border.backgroundSize,
      backgroundPosition: border.backgroundPosition,
      height: border.height,
    }"
  ></div>
</template>
`;
}

/** React component that loads and draws a published border. */
export function serverBorderReactSnippet(assetUrl: string, settings: SnippetSettings): string {
  return `import { useEffect, useState } from "react";
import { renderBorder } from "kbach-khmer";

async function loadBorder() {
${loadAsset(assetUrl, "  ")}
  return renderBorder(asset, { color: "${settings.color}", motifSize: ${settings.motifSize} });
}

export function PageBorder() {
  const [border, setBorder] = useState(null);
  useEffect(() => {
    loadBorder().then(setBorder, console.error);
  }, []);
  if (!border) return null;
  return (
    <div
      aria-hidden="true"
      style={{
        backgroundImage: border.backgroundImage,
        backgroundRepeat: border.backgroundRepeat,
        backgroundSize: border.backgroundSize,
        backgroundPosition: border.backgroundPosition,
        height: border.height,
      }}
    />
  );
}
`;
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

/** Node.js script that saves a published border as CSS, so a site needs no catalog server. */
export function saveBorderSnippet(assetUrl: string, settings: SnippetSettings): string {
  return `// Run with Node.js 22.12 or later: node border.mjs
import { writeFile } from "node:fs/promises";
import { renderBorder } from "kbach-khmer";

${loadAsset(assetUrl)}

const border = renderBorder(asset, { color: "${settings.color}", motifSize: ${settings.motifSize} });

await writeFile("border.css", \`.page-border { \${border.cssText} }\\n\`);
`;
}
