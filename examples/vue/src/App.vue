<script setup lang="ts">
// Minimal Vue consumer of the kbach-khmer package. Vue is only a consumer:
// the library has no Vue dependency and is used through its public entry points.
import { computed, ref, shallowRef, watchEffect } from "vue";
import { KbachKhmerError, exportBorderSvg, renderBorder, type BorderRender } from "kbach-khmer";
// Development fixture: test geometry, NOT Khmer artwork (see the notice on the page).
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";

const asset = devGeometricBorder;

const colorText = ref(asset.color.default.toUpperCase());
// Vue's v-model casts `type="number"` inputs to numbers when it can, and keeps
// the raw string otherwise, so these hold either.
const motifSizeText = ref<string | number>(asset.motifSize.default);
const exportWidthText = ref<string | number>(1280);
const exportHeightText = ref<string | number>("");

const error = ref<KbachKhmerError | null>(null);
const message = ref("");
// The last successfully rendered border stays visible while input is invalid.
const border = shallowRef<BorderRender>(renderBorder(asset));

/** An empty field becomes NaN so the library reports it as invalid. */
function toNumber(value: string | number): number {
  if (typeof value === "number") return value;
  return value.trim() === "" ? Number.NaN : Number(value);
}

function options() {
  return { color: colorText.value.trim(), motifSize: toNumber(motifSizeText.value) };
}

function handle(e: unknown): void {
  if (!(e instanceof KbachKhmerError)) throw e;
  error.value = e;
}

watchEffect(() => {
  try {
    border.value = renderBorder(asset, options());
    error.value = null;
    message.value = `Rendering ${border.value.assetId} (${border.value.revision}): ${border.value.backgroundSize} tile, color ${border.value.color}.`;
  } catch (e) {
    handle(e);
  }
});

const pickerColor = computed({
  get: () => border.value.color,
  set: (value: string) => {
    colorText.value = value.toUpperCase();
  },
});

// Apply the generated values as inline styles on decorative elements.
const borderStyle = computed(() => ({
  backgroundImage: border.value.backgroundImage,
  backgroundRepeat: border.value.backgroundRepeat,
  backgroundSize: border.value.backgroundSize,
  backgroundPosition: border.value.backgroundPosition,
  height: border.value.height,
}));

const invalid = (path: string) => (error.value?.path === path ? "true" : "false");

const jsCode = computed(() =>
  [
    'import { renderBorder } from "kbach-khmer";',
    'import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";',
    "",
    `const border = computed(() => renderBorder(devGeometricBorder, { color: "${border.value.color}", motifSize: ${border.value.motifSize} }));`,
    "",
    "<!-- template -->",
    '<div aria-hidden="true" :style="{',
    "  backgroundImage: border.backgroundImage,",
    "  backgroundRepeat: border.backgroundRepeat,",
    "  backgroundSize: border.backgroundSize,",
    "  backgroundPosition: border.backgroundPosition,",
    "  height: border.height,",
    '}"></div>',
  ].join("\n"),
);

function download(): void {
  const rawHeight = exportHeightText.value;
  const height =
    typeof rawHeight === "string" && rawHeight.trim() === "" ? undefined : toNumber(rawHeight);
  try {
    const file = exportBorderSvg(asset, {
      ...options(),
      width: toNumber(exportWidthText.value),
      ...(height === undefined ? {} : { height }),
    });
    error.value = null;
    const url = URL.createObjectURL(new Blob([file.svg], { type: file.mimeType }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message.value = `Downloaded ${file.fileName}: ${file.width}×${file.height}px, ${file.tileCount} repeat units.`;
  } catch (e) {
    handle(e);
  }
}
</script>

<template>
  <main class="page">
    <h1>Kbach Khmer — Vue example</h1>
    <p class="notice">
      <strong>Development fixture.</strong> This border uses simple geometric test shapes created to
      exercise the software. It is not Khmer artwork and has not been culturally reviewed.
    </p>

    <!-- Decorative: hidden from assistive technology and outside the reading order. -->
    <div class="border" aria-hidden="true" :style="borderStyle"></div>

    <section class="panel" aria-labelledby="settings-heading">
      <h2 id="settings-heading">Border settings</h2>
      <div class="fields">
        <div class="field">
          <label for="color-text">Foreground color (#RRGGBB)</label>
          <div class="color-row">
            <input v-model="pickerColor" type="color" aria-label="Foreground color picker" />
            <input
              id="color-text"
              v-model="colorText"
              type="text"
              autocomplete="off"
              spellcheck="false"
              aria-describedby="color-help"
              :aria-invalid="invalid('options.color')"
            />
          </div>
          <p id="color-help" class="help">Six-digit hex value, for example #8B5E34.</p>
        </div>
        <div class="field">
          <label for="motif-size">Motif size (CSS px)</label>
          <input
            id="motif-size"
            v-model="motifSizeText"
            type="number"
            step="any"
            inputmode="decimal"
            aria-describedby="size-help"
            :aria-invalid="invalid('options.motifSize')"
          />
          <p id="size-help" class="help">
            Width of one repeat unit, {{ asset.motifSize.min }}–{{ asset.motifSize.max }}. Fractions
            are allowed.
          </p>
        </div>
      </div>

      <div class="export-row">
        <div class="field">
          <label for="export-width">Export width (px)</label>
          <input
            id="export-width"
            v-model="exportWidthText"
            type="number"
            step="1"
            min="1"
            :aria-invalid="invalid('options.width')"
          />
        </div>
        <div class="field">
          <label for="export-height">Export height (px, optional)</label>
          <input
            id="export-height"
            v-model="exportHeightText"
            type="number"
            step="1"
            min="1"
            placeholder="Tile height"
            :aria-invalid="invalid('options.height')"
          />
        </div>
        <button type="button" @click="download">Download SVG</button>
      </div>

      <p class="status" :class="{ 'status--error': error }" role="status" aria-live="polite">
        {{ error ? error.message : message }}
      </p>
    </section>

    <section class="panel" aria-labelledby="partial-heading">
      <h2 id="partial-heading">Container ending partway through a repeat</h2>
      <p class="help">
        This container is at most 301.5px wide (narrower on small screens), so the final repeat unit
        is clipped.
      </p>
      <div class="border border--partial" aria-hidden="true" :style="borderStyle"></div>
    </section>

    <section class="panel" aria-labelledby="code-heading">
      <h2 id="code-heading">Apply the generated CSS values</h2>
      <pre><code>{{ jsCode }}</code></pre>
      <h2 style="margin-top: 16px">Generated CSS declarations</h2>
      <pre><code>.kbach-border {
  {{ border.cssText.split("; ").join(";\n  ") }}
}</code></pre>
    </section>
  </main>
</template>
