/**
 * Problems and notes reported by the importer. Every problem names what was
 * found, where, and one practical correction a designer can make in their
 * drawing program.
 */

export type ImportIssueCode =
  /** The file is larger than {@link IMPORT_LIMITS.maxBytes}. */
  | "FILE_TOO_LARGE"
  /** The bytes are not valid UTF-8 text. */
  | "NOT_UTF8"
  /** The XML is not well formed (unclosed tag, bad character, undefined entity…). */
  | "MALFORMED_XML"
  /** A document type declaration, which can declare entities or external files. */
  | "DOCTYPE"
  /** A processing instruction such as `<?xml-stylesheet …?>`. */
  | "PROCESSING_INSTRUCTION"
  /** The root element is not an SVG `<svg>` element. */
  | "NOT_SVG"
  /** Too many elements or nesting levels. */
  | "TOO_COMPLEX"
  | "MISSING_VIEWBOX"
  | "INVALID_VIEWBOX"
  /** An icon's drawing area must be square. */
  | "NOT_SQUARE"
  | "SCRIPT"
  | "EVENT_HANDLER"
  /** A link to another file or to another element (`href`, `url(…)`). */
  | "EXTERNAL_REFERENCE"
  /** Embedded HTML (`<foreignObject>`, XHTML elements) or a raster image. */
  | "EMBEDDED_CONTENT"
  | "UNSUPPORTED_ELEMENT"
  | "UNSUPPORTED_ATTRIBUTE"
  /** A CSS style sheet, or a style property the importer does not support. */
  | "UNSUPPORTED_STYLE"
  | "TEXT"
  | "STROKE"
  | "TRANSPARENCY"
  /** Hidden content (`display: none`, `visibility: hidden`). */
  | "HIDDEN_CONTENT"
  | "UNSUPPORTED_COLOR"
  | "MULTIPLE_COLORS"
  /** One path whose parts cross each other and leave an opening where they overlap. */
  | "COMPOUND_PATH"
  | "SELF_INTERSECTING"
  | "UNSUPPORTED_TRANSFORM"
  | "UNSUPPORTED_UNIT"
  | "INVALID_VALUE"
  | "OUT_OF_BOUNDS"
  /** A loader's shape outside the groups that move. */
  | "UNGROUPED_SHAPE"
  /** A loader's group without a name, or with the name of another group. */
  | "UNNAMED_PART"
  /** No part of a loader moves. */
  | "MISSING_MOVEMENT"
  /** A loader's movement that cannot be read, or that the library refuses. */
  | "INVALID_MOVEMENT"
  /** Nothing visible to convert. */
  | "EMPTY";

export interface ImportIssue {
  readonly code: ImportIssueCode;
  /** What is wrong, in one sentence. */
  readonly message: string;
  /** What the designer can do about it, in one sentence. */
  readonly fix: string;
  /** The element, e.g. `<path id="leaf">`. */
  readonly element?: string;
  readonly attribute?: string;
  /** Line in the file (the end of the element's start tag). */
  readonly line?: number;
}

export type ImportNoteCode =
  /** A shape with no fill and no stroke draws nothing, so it was not converted. */
  | "SKIPPED_INVISIBLE"
  /** A filled path that was not explicitly closed; SVG fills it as closed. */
  | "CLOSED_AUTOMATICALLY"
  /** No fill color was set anywhere, so SVG's default (black) applies. */
  | "DEFAULT_FILL"
  /** An arc, ellipse or rounded corner, stored as very close curves. */
  | "ARC_CONVERTED"
  /** Editor data (Inkscape, Illustrator, metadata, title) that never draws. */
  | "IGNORED_EDITOR_DATA";

/** Information about a successful conversion that the designer should know. */
export interface ImportNote {
  readonly code: ImportNoteCode;
  readonly message: string;
  readonly element?: string;
  readonly line?: number;
}

/** Thrown internally to stop at a problem that makes further checks pointless. */
export class StopImport extends Error {
  constructor() {
    super("import stopped");
  }
}
