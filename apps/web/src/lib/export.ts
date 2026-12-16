import { TECHNICAL_LIMITS } from "kbach-khmer";
/**
 * Browser-only export helpers for the playground. The core library produces
 * SVG; converting it to PNG needs a canvas, so it lives here, not in the
 * library (document 04).
 */

/**
 * PNG limits for the playground. A 4096 × 4096 RGBA canvas already needs about
 * 64 MB of memory, so PNG is capped below the library's 8192px SVG limit.
 * These are technical limits, not design or cultural rules.
 */
export const PNG_LIMITS = Object.freeze({ maxDimension: 4096, maxPixels: 4096 * 4096 });

/** Returns an error message, or `null` when the PNG size is allowed. */
export function checkPngSize(width: number, height: number): string | null {
  for (const [value, label] of [
    [width, "Width"],
    [height, "Height"],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > PNG_LIMITS.maxDimension) {
      return `${label} must be a whole number of pixels between 1 and ${PNG_LIMITS.maxDimension} for PNG export.`;
    }
  }
  if (width * height > PNG_LIMITS.maxPixels) {
    return `PNG export is limited to ${PNG_LIMITS.maxPixels.toLocaleString("en-US")} pixels.`;
  }
  return null;
}

/** Rasterize a standalone SVG document at its declared pixel size. */
export async function svgToPng(
  svg: string,
  width: number,
  height: number,
  background: string | null,
): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image(width, height);
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not create a drawing canvas.");
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
    }
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("The browser could not encode the PNG.")),
        "image/png",
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Save a blob with a file name through a temporary link. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Validate text first so a partial number cannot silently use an automatic dimension. */
export function exportPixels(text: string, automatic?: number): number {
  if (text === "" && automatic !== undefined) return automatic;
  return /^\d+$/.test(text) ? Number(text) : Number.NaN;
}

export function dimensionIssue(width: number, height: number, png: boolean): string | null {
  if (png) return checkPngSize(width, height);
  const max = TECHNICAL_LIMITS.maxExportDimension;
  for (const [value, label] of [
    [width, "Width"],
    [height, "Height"],
  ] as const) {
    if (!Number.isInteger(value) || value < 1 || value > max)
      return `${label} must be a whole number between 1 and ${max} px.`;
  }
  return null;
}
