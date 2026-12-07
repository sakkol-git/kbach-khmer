/**
 * Code shown in the playground. Generated from the same settings the preview
 * uses, so a developer copies exactly what they see.
 */
import type { BorderRender } from "kbach-khmer";
import type { CatalogEntry } from "./catalog";

export interface SnippetSettings {
  readonly color: string;
  readonly motifSize: number;
}

export function javascriptSnippet(entry: CatalogEntry, settings: SnippetSettings): string {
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

export function vueSnippet(entry: CatalogEntry, settings: SnippetSettings): string {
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

export function reactSnippet(entry: CatalogEntry, settings: SnippetSettings): string {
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
