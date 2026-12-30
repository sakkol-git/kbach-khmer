/**
 * How the parts of a loading animation move. The movement is written in the
 * SVG file itself, so one file holds the whole loader:
 *
 * - every top-level group is one part, named by its `id`;
 * - `data-motion` on a group holds its movements, as a JSON list in the form
 *   of the library's `LoaderMotion`;
 * - `data-step="true"` makes a group one step of progress;
 * - `data-duration` on `<svg>` is the length of one cycle in milliseconds.
 *
 * Browsers and drawing programs ignore these attributes, so the file stays an
 * ordinary still drawing everywhere else.
 */
import {
  KbachKhmerError,
  LOADER_SCHEMA_VERSION,
  TECHNICAL_LIMITS,
  validateLoaderAsset,
  type Drawing,
  type LoaderAsset,
  type LoaderMotion,
} from "kbach-khmer";
import { parseXml, type XmlElement } from "./xml.js";

/** One moving part. Its shapes follow those of the part before it in `drawing.shapes`. */
export interface MovementPart {
  /** The `id` of the group in the file. */
  readonly name: string;
  /** How many shapes of the drawing belong to it. */
  readonly shapes: number;
  /** `true` when the part is one step of progress. */
  readonly step: boolean;
  readonly motions: readonly LoaderMotion[];
}

export interface Movement {
  /** Length of one cycle in milliseconds. */
  readonly duration: { readonly default: number; readonly min: number; readonly max: number };
  readonly parts: readonly MovementPart[];
}

/** What a designer sets: how each part moves, and how long one cycle takes. */
export interface MovementSettings {
  readonly duration: number;
  readonly parts: readonly Pick<MovementPart, "name" | "step" | "motions">[];
}

/** The cycle of a file that does not say how long it is, in milliseconds. */
export const DEFAULT_DURATION = 2000;

const SVG_NS = "http://www.w3.org/2000/svg";
const NOT_DRAWN = new Set(["title", "desc", "metadata", "defs"]);

export function dataAttribute(el: XmlElement, name: string): string | undefined {
  return el.attributes.find((a) => a.uri === "" && a.name === name)?.value;
}

export function hasMovement(el: XmlElement): boolean {
  return ["data-motion", "data-step"].some((name) => dataAttribute(el, name) !== undefined);
}

/**
 * The groups that are the parts of a loader: the top-level ones. Drawing
 * programs often put a whole drawing in one layer. Such a wrapper, which only
 * holds groups and has no movement of its own, is looked through.
 */
export function partGroups(root: XmlElement): XmlElement[] {
  let level = root;
  for (;;) {
    const drawn = level.children.filter(
      (child): child is XmlElement =>
        child.type === "element" && child.uri === SVG_NS && !NOT_DRAWN.has(child.local),
    );
    const groups = drawn.filter(({ local }) => local === "g");
    const [only] = groups;
    if (drawn.length !== 1 || !only || hasMovement(only)) return groups;
    const inside = only.children.filter(
      (child): child is XmlElement => child.type === "element" && child.uri === SVG_NS,
    );
    if (!inside.some(({ local }) => local === "g")) return groups;
    if (inside.some(({ local }) => local !== "g" && !NOT_DRAWN.has(local))) return groups;
    level = only;
  }
}

/** The range of speeds a loader offers around the one its designer chose. */
export function durationRange(duration: number): Movement["duration"] {
  const { minLoaderDuration, maxLoaderDuration } = TECHNICAL_LIMITS;
  return {
    default: duration,
    min: Math.max(minLoaderDuration, Math.round(duration / 2)),
    max: Math.min(maxLoaderDuration, duration * 3),
  };
}

/**
 * The library's loader for an imported drawing, to check it and to show it
 * moving before it is published. It is a draft: its record says so, and its
 * sizes are the widest range the library allows.
 *
 * @throws {KbachKhmerError} when the drawing and movement are not a valid loader.
 */
export function draftLoader(
  artwork: { readonly drawing: Drawing; readonly movement: Movement },
  color: string,
): LoaderAsset {
  const { drawing, movement } = artwork;
  let next = 0;
  const parts = movement.parts.map(({ shapes, step, motions }) => {
    const first = next;
    next += shapes;
    return { shapes: drawing.shapes.slice(first, next), step, motions };
  });
  if (next !== drawing.shapes.length) {
    throw new KbachKhmerError(
      "INVALID_ASSET",
      "asset.parts",
      "must hold every shape of the drawing",
    );
  }
  const { minLoaderSize, maxLoaderSize } = TECHNICAL_LIMITS;
  return validateLoaderAsset({
    schemaVersion: LOADER_SCHEMA_VERSION,
    kind: "loader",
    id: "draft-loader",
    revision: "draft",
    label: "Draft loader (not reviewed)",
    area: { width: drawing.width, height: drawing.height },
    parts,
    duration: movement.duration,
    color: { default: color },
    size: { default: 64, min: minLoaderSize, max: maxLoaderSize },
    provenance: {
      kind: "development-fixture",
      author: "kbach-khmer-svg-import",
      note: "A draft from an imported SVG file, for checks and previews only.",
    },
    review: { status: "not-reviewed" },
  });
}

/**
 * A first movement for a file that has named groups but says nothing about
 * movement: the parts light up one after the other, and each is one step of
 * progress. `null` when the file already moves, has no named groups, or is not
 * well-formed XML; the importer then says what is wrong.
 */
export function startingMovement(svg: string): MovementSettings | null {
  const parsed = parseXml(svg.replace(/^\uFEFF/, ""));
  if (!parsed.ok) return null;
  const groups = partGroups(parsed.root);
  const names = groups.map((group) => dataAttribute(group, "id") ?? "");
  if (groups.some(hasMovement) || !names.some((name) => name.trim() !== "")) return null;
  const count = names.length;
  return {
    duration: DEFAULT_DURATION,
    parts: names.map((name, i) => ({
      name,
      step: count > 1,
      motions: [
        count > 1
          ? {
              type: "trail",
              from: 0.2,
              phase: Number((((count - i) % count) / count).toFixed(4)),
              times: 1,
            }
          : { type: "fade", from: 0.3, phase: 0, times: 1 },
      ],
    })),
  };
}

const MOVEMENT_ATTRIBUTES = new Set(["data-motion", "data-step", "data-duration"]);

/** A start tag without its movement attributes, and with `added` at its end. */
function retagged(tag: string, added: string): string {
  const name = /^<[^\s/>]+/.exec(tag)![0];
  const end = /\s*\/?>$/.exec(tag)![0];
  const kept = tag
    .slice(name.length, tag.length - end.length)
    // Takes each attribute whole, so a value that looks like one is left alone.
    .replace(/\s+([^\s=]+)\s*=\s*("[^"]*"|'[^']*')/g, (attribute, key: string) =>
      MOVEMENT_ATTRIBUTES.has(key) ? "" : attribute,
    );
  return `${name}${kept}${added}${end}`;
}

const quoted = (value: unknown) =>
  JSON.stringify(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&#39;");

/**
 * The same SVG file with this movement written in it. Everything else in the
 * file stays exactly as it was. Movement the file already had is replaced; a
 * group that `settings` does not name stands still.
 *
 * @throws {TypeError} when the text is not well-formed XML.
 */
export function withMovement(svg: string, settings: MovementSettings): string {
  const text = svg.replace(/^\uFEFF/, "");
  const parsed = parseXml(text);
  if (!parsed.ok) throw new TypeError(parsed.issue.message);
  const settingsOf = new Map(settings.parts.map((part) => [part.name, part]));
  const edits = [
    { element: parsed.root, added: ` data-duration="${settings.duration}"` },
    ...partGroups(parsed.root).map((element) => {
      const part = settingsOf.get(dataAttribute(element, "id") ?? "");
      const motion = part?.motions.length ? ` data-motion='${quoted(part.motions)}'` : "";
      return { element, added: `${motion}${part?.step ? ` data-step="true"` : ""}` };
    }),
  ];
  let out = "";
  let done = 0;
  // Every part starts after the one before it, so one pass in order is enough.
  for (const { element, added } of edits) {
    // "<" cannot appear inside a tag, so the last one before its end opens it.
    const start = text.lastIndexOf("<", element.tagEnd - 1);
    out += text.slice(done, start) + retagged(text.slice(start, element.tagEnd), added);
    done = element.tagEnd;
  }
  return out + text.slice(done);
}
