/**
 * Code shown in the playground. Generated from the same settings the preview
 * uses, so a developer copies exactly what they see.
 */
import type { BorderRender } from "kbach-khmer";
import type { BorderEntry, Exported, IconEntry } from "./catalog";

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

const element = document.querySelector(".page-border");
element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat;
element.style.backgroundSize = border.backgroundSize;
element.style.backgroundPosition = border.backgroundPosition;
element.style.height = border.height;
element.setAttribute("aria-hidden", "true"); // decorative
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

/** JavaScript for an icon, with the size and color shown in the playground. */
export function iconJavascriptSnippet(
  entry: Exported<IconEntry>,
  settings: IconSnippetSettings,
): string {
  const action = entry.exampleAction;
  const usage =
    action === null
      ? `// Decorative: the SVG is marked aria-hidden="true" by default.
document.querySelector(".icon-slot").innerHTML = svg;`
      : `// Inside a control with its own name, keep the default aria-hidden="true".
const button = document.querySelector("button.${action.toLowerCase()}");
button.setAttribute("aria-label", "${action}");
button.innerHTML = svg;`;
  return `import { renderIcon } from "kbach-khmer";
import { ${entry.exportName} } from "${entry.importPath}";

const { svg } = renderIcon(${entry.exportName}, { size: ${settings.size}, color: "${settings.color}" });

${usage}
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
