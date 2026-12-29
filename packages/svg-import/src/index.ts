/**
 * kbach-khmer-svg-import: converts a designer's SVG file into plain Kbach
 * Khmer drawing geometry (`{ width, height, shapes }`), or explains exactly
 * why it cannot.
 *
 * This is an authoring tool, kept apart from the runtime library: code that
 * only renders assets with `renderIcon` or `renderBorder` never loads an XML
 * parser. The importer needs no browser globals either, so the same
 * conversion runs in a browser, in Node.js or in a build script, and the same
 * file with the same options always produces the same geometry.
 *
 * Its output is reviewable draft data. It never creates an asset record,
 * provenance, review status or package export.
 */
import { validateDrawing, type BorderShape, type Drawing } from "kbach-khmer";
import { convert, type ImportKind, type ViewBox } from "./convert.js";
import type { ImportIssue, ImportNote } from "./issues.js";
import { IMPORT_LIMITS, parseXml } from "./xml.js";

export { IMPORT_LIMITS } from "./xml.js";
export type { ImportIssue, ImportIssueCode, ImportNote, ImportNoteCode } from "./issues.js";
export type { ImportKind, ViewBox } from "./convert.js";

/**
 * Identifies this conversion's rules. Store it with the converted revision so
 * a server can repeat exactly the same conversion from the original file.
 *
 * Version 2 added curves and holes. Every file version 1 accepted converts to
 * the same geometry in version 2.
 */
export const CONVERTER_ID = "kbach-khmer-svg-import/2";

export interface ImportOptions {
  /**
   * `"icon"`: one square drawing; the viewBox must be square.
   * `"horizontal-border"`: one repeat unit; the viewBox is the unit, edge to edge.
   */
  readonly kind: ImportKind;
}

/** What the file showed, reported even when it cannot be converted. */
export interface ImportDetails {
  /** The file's viewBox, or `null` when missing or unreadable. */
  readonly viewBox: ViewBox | null;
  /** Distinct visible fill colors, lowercase `#rrggbb`, in document order. */
  readonly colors: readonly string[];
  /** Size of the file in bytes. */
  readonly byteLength: number;
}

export interface ImportedArtwork {
  readonly kind: ImportKind;
  /** The viewBox as the drawing area (moved to 0, 0), with shapes in document order. */
  readonly drawing: Drawing;
  /** The single foreground color, lowercase `#rrggbb`. */
  readonly color: string;
  /** Number of converted shapes by type. */
  readonly counts: Readonly<Record<BorderShape["type"], number>>;
}

export type ImportResult =
  | {
      readonly ok: true;
      readonly artwork: ImportedArtwork;
      readonly notes: readonly ImportNote[];
      readonly details: ImportDetails;
    }
  | {
      readonly ok: false;
      readonly issues: readonly ImportIssue[];
      readonly notes: readonly ImportNote[];
      readonly details: ImportDetails;
    };

// Available in browsers, Node.js, Deno and Bun; declared here so the package
// can compile against the plain ES2022 library without DOM types.
declare const TextDecoder: new (
  label: string,
  options: { fatal: boolean },
) => { decode(input: Uint8Array): string };

function utf8Length(text: string): number {
  let length = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    length += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return length;
}

function failure(issue: ImportIssue, byteLength: number): ImportResult {
  return {
    ok: false,
    issues: [issue],
    notes: [],
    details: { viewBox: null, colors: [], byteLength },
  };
}

/**
 * Validate and convert an SVG file.
 *
 * The file is untrusted: its size is checked before parsing, the XML must be
 * well formed with no DOCTYPE, entities or processing instructions, and only
 * an explicit allowlist of SVG elements, attributes and style properties is
 * accepted. Scripts, event handlers, links, embedded HTML and images are
 * refused. Supported: filled `rect`, `circle`, `ellipse`, `polygon`,
 * `polyline` and `path` with straight lines, curves and holes, in groups, with
 * inherited fill and affine transforms. Curves are kept exactly; arcs,
 * ellipses and rounded corners become very close curves, with a note.
 * Strokes, transparency, several colors, gradients, clipping, masks, filters
 * and text are reported, never approximated. Coordinates are rounded to 4 decimal places, the precision
 * of the renderer's output.
 *
 * @param source The file's bytes (preferred) or its text.
 * @throws {TypeError} only for an invalid `options.kind`; problems with the
 *   file are returned as `issues`.
 */
export function importSvg(source: Uint8Array | string, options: ImportOptions): ImportResult {
  const kind = options?.kind;
  if (kind !== "icon" && kind !== "horizontal-border") {
    throw new TypeError('options.kind must be "icon" or "horizontal-border"');
  }

  const byteLength = typeof source === "string" ? utf8Length(source) : source.byteLength;
  if (byteLength > IMPORT_LIMITS.maxBytes) {
    return failure(
      {
        code: "FILE_TOO_LARGE",
        message: `The file is ${Math.ceil(byteLength / 1024)} KB; the limit is ${IMPORT_LIMITS.maxBytes / 1024} KB.`,
        fix: "Export without embedded previews or editor data (for example “Plain SVG” or “Optimized SVG”), or simplify the drawing.",
      },
      byteLength,
    );
  }
  let text: string;
  if (typeof source === "string") {
    text = source.replace(/^\uFEFF/, "");
  } else {
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(source);
    } catch {
      return failure(
        {
          code: "NOT_UTF8",
          message: "The file is not UTF-8 text.",
          fix: "Save or export the SVG with UTF-8 encoding.",
        },
        byteLength,
      );
    }
  }

  const parsed = parseXml(text);
  if (!parsed.ok) return failure(parsed.issue, byteLength);

  const out = convert(parsed.root, kind);
  const details: ImportDetails = { viewBox: out.viewBox, colors: out.colors, byteLength };
  if (out.issues.length > 0) {
    return { ok: false, issues: out.issues, notes: out.notes, details };
  }

  const drawing: Drawing = { width: out.width, height: out.height, shapes: out.shapes };
  try {
    validateDrawing(drawing);
  } catch (error) {
    return {
      ok: false,
      issues: [
        {
          code: "INVALID_VALUE",
          message: `The converted drawing failed the library's checks: ${error instanceof Error ? error.message : String(error)}.`,
          fix: "Check that every shape lies inside the artboard, then export again.",
        },
      ],
      notes: out.notes,
      details,
    };
  }
  const counts = { rect: 0, circle: 0, polygon: 0, outline: 0 };
  for (const shape of out.shapes) counts[shape.type] += 1;
  return {
    ok: true,
    artwork: { kind, drawing, color: out.colors[0]!, counts },
    notes: out.notes,
    details,
  };
}
