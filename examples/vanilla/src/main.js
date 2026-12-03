// Plain JavaScript consumer of the kbach-khmer package. It imports only the
// public package entry points, never the library source.
import { KbachKhmerError, exportBorderSvg, renderBorder } from "kbach-khmer";
// Development fixture: test geometry, NOT Khmer artwork (see the notice on the page).
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";

const asset = devGeometricBorder;

/** @param {string} id */
function byId(id) {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing #${id}`);
  return element;
}

const borders = [byId("border-full"), byId("border-partial")];
const colorPicker = /** @type {HTMLInputElement} */ (byId("color-picker"));
const colorText = /** @type {HTMLInputElement} */ (byId("color-text"));
const motifSize = /** @type {HTMLInputElement} */ (byId("motif-size"));
const exportWidth = /** @type {HTMLInputElement} */ (byId("export-width"));
const exportHeight = /** @type {HTMLInputElement} */ (byId("export-height"));
const status = byId("status");
const jsCode = byId("js-code");
const cssCode = byId("css-code");

colorText.value = asset.color.default.toUpperCase();
colorPicker.value = asset.color.default;
motifSize.value = String(asset.motifSize.default);
byId("size-help").textContent =
  `Width of one repeat unit, ${asset.motifSize.min}–${asset.motifSize.max}. Fractions are allowed.`;

/** @param {string} message @param {boolean} isError */
function showStatus(message, isError) {
  status.textContent = message;
  status.classList.toggle("status--error", isError);
}

/** Parse a number input; an empty field becomes NaN so the library reports it. */
function readNumber(/** @type {HTMLInputElement} */ input) {
  return input.value.trim() === "" ? Number.NaN : Number(input.value);
}

function currentOptions() {
  return { color: colorText.value.trim(), motifSize: readNumber(motifSize) };
}

/** @param {unknown} error */
function describeError(error) {
  if (error instanceof KbachKhmerError) return error.message;
  throw error;
}

function markInvalid(/** @type {string | null} */ path) {
  colorText.setAttribute("aria-invalid", String(path === "options.color"));
  motifSize.setAttribute("aria-invalid", String(path === "options.motifSize"));
  exportWidth.setAttribute("aria-invalid", String(path === "options.width"));
  exportHeight.setAttribute("aria-invalid", String(path === "options.height"));
}

function update() {
  const options = currentOptions();
  let border;
  try {
    border = renderBorder(asset, options);
  } catch (error) {
    // Keep the last valid border visible and explain what to fix.
    markInvalid(error instanceof KbachKhmerError ? error.path : null);
    showStatus(describeError(error), true);
    return;
  }
  markInvalid(null);

  for (const element of borders) {
    element.style.backgroundImage = border.backgroundImage;
    element.style.backgroundRepeat = border.backgroundRepeat;
    element.style.backgroundSize = border.backgroundSize;
    element.style.backgroundPosition = border.backgroundPosition;
    element.style.height = border.height;
  }
  if (/^#[0-9a-f]{6}$/i.test(options.color)) colorPicker.value = border.color;

  jsCode.textContent = [
    'import { renderBorder } from "kbach-khmer";',
    'import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";',
    "",
    `const border = renderBorder(devGeometricBorder, { color: "${border.color}", motifSize: ${border.motifSize} });`,
    "",
    "element.style.backgroundImage = border.backgroundImage;",
    "element.style.backgroundRepeat = border.backgroundRepeat; // repeat-x",
    `element.style.backgroundSize = border.backgroundSize; // ${border.backgroundSize}`,
    "element.style.backgroundPosition = border.backgroundPosition; // left top",
    `element.style.height = border.height; // ${border.height}`,
    'element.setAttribute("aria-hidden", "true"); // decorative',
  ].join("\n");
  cssCode.textContent = `.kbach-border {\n  ${border.cssText.split("; ").join(";\n  ")}\n}`;
  showStatus(
    `Rendering ${border.assetId} (${border.revision}): ${border.backgroundSize} tile, color ${border.color}.`,
    false,
  );
}

function download() {
  const height = exportHeight.value.trim() === "" ? undefined : readNumber(exportHeight);
  let file;
  try {
    file = exportBorderSvg(asset, {
      ...currentOptions(),
      width: readNumber(exportWidth),
      ...(height === undefined ? {} : { height }),
    });
  } catch (error) {
    markInvalid(error instanceof KbachKhmerError ? error.path : null);
    showStatus(describeError(error), true);
    return;
  }
  markInvalid(null);
  const url = URL.createObjectURL(new Blob([file.svg], { type: file.mimeType }));
  const link = document.createElement("a");
  link.href = url;
  link.download = file.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus(
    `Downloaded ${file.fileName}: ${file.width}×${file.height}px, ${file.tileCount} repeat units.`,
    false,
  );
}

colorPicker.addEventListener("input", () => {
  colorText.value = colorPicker.value.toUpperCase();
  update();
});
colorText.addEventListener("input", update);
motifSize.addEventListener("input", update);
byId("download").addEventListener("click", download);

update();
