import { KbachKhmerError } from "kbach-khmer";

const FIELDS = {
  "options.color": ["color", "Color"],
  "options.motifSize": ["motifSize", "Motif size"],
  "options.size": ["size", "Size"],
  "options.width": ["width", "Width"],
  "options.height": ["height", "Height"],
} as const;

export interface ErrorDescription {
  /** Its text is `errors.library.*`. */
  readonly key: (typeof FIELDS)[keyof typeof FIELDS][0] | "tooLarge" | "general";
  /** The library's or browser's own English sentence, which can be more precise. */
  readonly detail: string | null;
}

/** What to say about an error from the library or the browser. */
export function describeError(error: unknown): ErrorDescription {
  if (error instanceof KbachKhmerError) {
    const [key, label] = FIELDS[error.path as keyof typeof FIELDS] ?? ["general", error.path];
    const prefix = `${error.path}: `;
    const detail = error.message.startsWith(prefix)
      ? error.message.slice(prefix.length)
      : error.message;
    // This one is about the whole file, not one field.
    if (error.code === "EXPORT_TOO_LARGE") return { key: "tooLarge", detail: `${detail}.` };
    return { key, detail: `${label} ${detail}.` };
  }
  return { key: "general", detail: error instanceof Error && error.message ? error.message : null };
}
