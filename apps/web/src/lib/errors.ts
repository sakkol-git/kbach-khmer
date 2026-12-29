import { KbachKhmerError } from "kbach-khmer";

const FIELD_LABELS: Record<string, string> = {
  "options.color": "Color",
  "options.motifSize": "Motif size",
  "options.width": "Width",
  "options.height": "Height",
};

/** A sentence for the interface from a library or browser error. */
export function describeError(error: unknown): string {
  if (error instanceof KbachKhmerError) {
    const label = FIELD_LABELS[error.path] ?? error.path;
    const prefix = `${error.path}: `;
    const detail = error.message.startsWith(prefix)
      ? error.message.slice(prefix.length)
      : error.message;
    // This one is about the whole file, not one field.
    if (error.code === "EXPORT_TOO_LARGE") return `${detail}.`;
    return `${label} ${detail}.`;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Something went wrong. Please try again.";
}
