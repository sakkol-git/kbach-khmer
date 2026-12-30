/**
 * Walks the parsed SVG tree with an explicit allowlist and converts what it
 * can represent exactly into library shapes. Anything else becomes an issue
 * that names the element and a correction. Nothing is dropped silently:
 * invisible shapes and ignored editor data are reported as notes.
 */
import { TECHNICAL_LIMITS, shapeBounds, type BorderShape } from "kbach-khmer";
import type { ImportIssue, ImportIssueCode, ImportNote, ImportNoteCode } from "./issues.js";
import { cornersOf, round, toLoops } from "./flatten.js";
import { DEFAULT_DURATION, hasMovement, partGroups } from "./movement.js";
import { resolveContours, type FillRule } from "./outline.js";
import { ellipsePath, parsePath, roundedRectPath, type Subpath } from "./path.js";
import { area2, overlaps, selfIntersects, type Point } from "./polygon.js";
import {
  IDENTITY,
  apply,
  determinant,
  isAxisAligned,
  multiply,
  parseTransform,
  uniformScale,
  type Matrix,
} from "./transform.js";
import { parseLength, parseNumberList, parseOpacity, parsePaint } from "./values.js";
import type { XmlElement, XmlNode } from "./xml.js";

export type ImportKind = "icon" | "horizontal-border" | "repeating-pattern" | "loader";

export interface ViewBox {
  readonly minX: number;
  readonly minY: number;
  readonly width: number;
  readonly height: number;
}

const SVG_NS = "http://www.w3.org/2000/svg";
const XHTML_NS = "http://www.w3.org/1999/xhtml";
const XLINK_NS = "http://www.w3.org/1999/xlink";
const XML_NS = "http://www.w3.org/XML/1998/namespace";
const XMLNS_NS = "http://www.w3.org/2000/xmlns/";

/** Drawing-program namespaces whose elements and attributes never draw anything. */
const EDITOR_NAMESPACES = new Set([
  "http://www.inkscape.org/namespaces/inkscape",
  "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd",
  "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  "http://creativecommons.org/ns#",
  "http://purl.org/dc/elements/1.1/",
  "http://ns.adobe.com/AdobeIllustrator/10.0/",
  "http://ns.adobe.com/AdobeSVGViewerExtensions/3.0/",
  "http://ns.adobe.com/Extensibility/1.0/",
  "http://ns.adobe.com/Graphs/1.0/",
  "http://ns.adobe.com/SaveForWeb/1.0/",
  "http://ns.adobe.com/Variables/1.0/",
  "http://ns.adobe.com/ImageReplacement/1.0/",
  "http://www.serif.com/",
  "http://www.bohemiancoding.com/sketch/ns",
]);

const SHAPES = new Set(["rect", "circle", "ellipse", "polygon", "polyline", "line", "path"]);
const DESCRIPTIVE = new Set(["title", "desc", "metadata"]);

/** Why a known SVG element is refused, and what to do instead. */
const REFUSED_ELEMENTS: Record<string, { code: ImportIssueCode; message: string; fix: string }> = {
  text: {
    code: "TEXT",
    message: "Text is not supported: it would depend on fonts installed on each device.",
    fix: "Convert the text to outlines (Illustrator: Type › Create Outlines; Inkscape: Path › Object to Path; Figma: Outline stroke / Flatten).",
  },
  style: {
    code: "UNSUPPORTED_STYLE",
    message: "A CSS style sheet (<style>) is not supported.",
    fix: "Export with presentation attributes instead (Illustrator: SVG Options › CSS Properties › Presentation Attributes).",
  },
  use: {
    code: "UNSUPPORTED_ELEMENT",
    message: "A linked copy (<use>, a symbol or clone) is not supported.",
    fix: "Expand or unlink symbols and clones before exporting (Inkscape: Edit › Clone › Unlink Clone; Illustrator: Break Link to Symbol).",
  },
  symbol: {
    code: "UNSUPPORTED_ELEMENT",
    message: "A symbol definition is not supported.",
    fix: "Expand symbols into plain shapes before exporting.",
  },
  linearGradient: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Gradients are not supported: an asset has one flat color.",
    fix: "Fill the shapes with one solid color.",
  },
  radialGradient: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Gradients are not supported: an asset has one flat color.",
    fix: "Fill the shapes with one solid color.",
  },
  pattern: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Pattern fills are not supported.",
    fix: "Expand the pattern into plain shapes (Illustrator: Object › Expand).",
  },
  clipPath: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Clipping paths are not supported.",
    fix: "Apply the clip to the shapes before exporting (Illustrator: Pathfinder › Crop; Inkscape: Path › Intersection), or release the clipping mask.",
  },
  mask: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Masks are not supported.",
    fix: "Release the mask, or merge it into the shapes before exporting.",
  },
  filter: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Filter effects (blur, shadow) are not supported.",
    fix: "Remove the effect; an asset is flat shapes in one color.",
  },
  marker: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Line markers (arrowheads) are not supported.",
    fix: "Expand the markers into shapes, or draw them as filled shapes.",
  },
  a: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Links (<a>) are not allowed in artwork.",
    fix: "Remove the link from the drawing.",
  },
  switch: {
    code: "UNSUPPORTED_ELEMENT",
    message: "Conditional content (<switch>) is not supported.",
    fix: "Export a plain SVG without conditional content.",
  },
};

const ANIMATION = new Set([
  "animate",
  "animateMotion",
  "animateTransform",
  "set",
  "mpath",
  "discard",
]);

/** Properties the importer resolves itself. */
const HANDLED_PROPERTIES = new Set([
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "opacity",
  "visibility",
  "display",
  "color",
  "clip-path",
  "mask",
  "filter",
  "mix-blend-mode",
  "isolation",
  "shape-rendering",
  "marker",
  "marker-start",
  "marker-mid",
  "marker-end",
]);

/**
 * Properties that cannot change how a filled, stroke-less shape looks, so
 * they are accepted and ignored: stroke details (strokes themselves are
 * refused), text and font properties (text is refused), editor leftovers.
 */
const INERT_PROPERTIES = new Set([
  "clip-rule",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "paint-order",
  "vector-effect",
  "enable-background",
  "color-interpolation",
  "color-interpolation-filters",
  "color-rendering",
  "image-rendering",
  "text-rendering",
  "pointer-events",
  "cursor",
  "overflow",
  "stop-color",
  "stop-opacity",
  "flood-color",
  "flood-opacity",
  "lighting-color",
  "letter-spacing",
  "word-spacing",
  "line-height",
  "writing-mode",
  "white-space",
  "direction",
  "unicode-bidi",
  "dominant-baseline",
  "alignment-baseline",
  "baseline-shift",
  "inline-size",
  "solid-color",
  "solid-opacity",
]);

function isInertProperty(name: string): boolean {
  return (
    INERT_PROPERTIES.has(name) ||
    name.startsWith("font") ||
    name.startsWith("text-") ||
    name.startsWith("-inkscape-") ||
    (name.startsWith("shape-") && name !== "shape-rendering")
  );
}

/** Attributes with no visual effect, accepted on any SVG element. */
const NEUTRAL_ATTRIBUTES = new Set(["id", "class", "lang", "tabindex", "focusable", "role"]);

const ROOT_ATTRIBUTES = new Set([
  "version",
  "baseProfile",
  "width",
  "height",
  "viewBox",
  "x",
  "y",
  "preserveAspectRatio",
  "zoomAndPan",
  "contentScriptType",
  "contentStyleType",
  "enable-background",
]);

const GEOMETRY_ATTRIBUTES: Record<string, readonly string[]> = {
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  polygon: ["points"],
  polyline: ["points"],
  line: ["x1", "y1", "x2", "y2"],
  path: ["d", "pathLength"],
};

/** Inherited presentation state while walking down the tree. */
interface Inherited {
  readonly fill: string | null;
  readonly fillOpacity: string | null;
  readonly fillRule: string | null;
  readonly stroke: string | null;
  readonly strokeWidth: string | null;
  readonly strokeOpacity: string | null;
  readonly visibility: string | null;
  readonly color: string | null;
  readonly matrix: Matrix;
}

interface Declaration {
  readonly value: string;
  /** `fill` for a presentation attribute, `style` for the style attribute. */
  readonly from: string;
}

interface Converted {
  readonly shape: BorderShape;
  readonly color: string;
  readonly element: string;
  readonly line: number;
  /** The part of a loader that holds the shape. */
  readonly part: XmlElement | null;
}

/** One part of a loader, as the file describes it. */
export interface ConvertedPart {
  readonly name: string;
  readonly shapes: number;
  readonly step: boolean;
  /** Read from the file and not checked yet. */
  readonly motions: readonly unknown[];
  readonly element: string;
  readonly line: number;
}

const MAX_ISSUES = 40;

export interface ConvertOutput {
  readonly issues: ImportIssue[];
  readonly notes: ImportNote[];
  readonly viewBox: ViewBox | null;
  readonly colors: string[];
  readonly shapes: BorderShape[];
  readonly width: number;
  readonly height: number;
  /** Only for a loader. */
  readonly parts: readonly ConvertedPart[];
  /** Only for a loader: one cycle in milliseconds. */
  readonly duration: number;
}

export function convert(root: XmlElement, kind: ImportKind): ConvertOutput {
  const issues: ImportIssue[] = [];
  const notes: ImportNote[] = [];
  const converted: Converted[] = [];
  /** Every visible fill color, including shapes that could not be converted. */
  const filled: { color: string; element: string; line: number }[] = [];
  const seen = new Set<string>();
  let anyFillSet = false;
  const parts = new Set(kind === "loader" ? partGroups(root) : []);
  let currentPart: XmlElement | null = null;

  function label(el: XmlElement): string {
    const id = el.attributes.find((a) => a.uri === "" && a.local === "id")?.value;
    const name = el.uri === SVG_NS || el.uri === "" ? el.local : el.name;
    return id ? `<${name} id="${id.slice(0, 40)}">` : `<${name}>`;
  }

  function issue(
    code: ImportIssueCode,
    message: string,
    fix: string,
    el?: XmlElement,
    attribute?: string,
  ): void {
    const key = `${code}|${el?.line ?? ""}|${el ? label(el) : ""}|${attribute ?? ""}`;
    if (seen.has(key) || issues.length >= MAX_ISSUES) return;
    seen.add(key);
    issues.push({
      code,
      message,
      fix,
      ...(el ? { element: label(el), line: el.line } : {}),
      ...(attribute ? { attribute } : {}),
    });
  }

  function note(code: ImportNoteCode, message: string, el?: XmlElement): void {
    const key = `note|${code}|${el?.line ?? ""}|${el ? label(el) : ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    notes.push({ code, message, ...(el ? { element: label(el), line: el.line } : {}) });
  }

  // 1. Security scan of the whole tree, including parts that never draw.
  function scan(el: XmlElement): void {
    const local = el.local.toLowerCase();
    if (local === "script") {
      issue(
        "SCRIPT",
        "The file contains a script.",
        "Remove the script; artwork files must not contain code.",
        el,
      );
    } else if (el.uri === XHTML_NS || (el.uri === SVG_NS && el.local === "foreignObject")) {
      issue(
        "EMBEDDED_CONTENT",
        "The file embeds HTML content.",
        "Remove the embedded HTML (foreignObject); draw everything as vector shapes.",
        el,
      );
    } else if (["iframe", "embed", "object", "audio", "video", "canvas"].includes(local)) {
      issue(
        "EMBEDDED_CONTENT",
        `The file embeds external content (<${el.local}>).`,
        "Remove it; artwork must be vector shapes only.",
        el,
      );
    } else if (el.uri === SVG_NS && el.local === "image") {
      issue(
        "EMBEDDED_CONTENT",
        "The file contains a raster image (<image>).",
        "Trace or redraw the image as vector shapes; embedded or linked pictures are not accepted.",
        el,
      );
    }
    for (const attr of el.attributes) {
      if (attr.uri === XMLNS_NS || attr.name === "xmlns") continue;
      if (/^on/i.test(attr.local) && attr.uri === "") {
        issue(
          "EVENT_HANDLER",
          `The ${attr.name} attribute runs a script.`,
          "Remove the event handler attribute.",
          el,
          attr.name,
        );
      } else if (attr.local === "href" && (attr.uri === "" || attr.uri === XLINK_NS)) {
        issue(
          "EXTERNAL_REFERENCE",
          `The ${attr.name} attribute links to another file or element.`,
          "Remove the link; every shape must be drawn directly in the file.",
          el,
          attr.name,
        );
      } else if (/url\s*\(/i.test(attr.value)) {
        issue(
          "EXTERNAL_REFERENCE",
          `The ${attr.name} attribute refers to another element or file with url(…) (a gradient, pattern, clip, mask, filter or marker).`,
          "Use one solid color and plain shapes; remove gradients, clipping, masks and effects.",
          el,
          attr.name,
        );
      }
    }
    for (const child of el.children) if (child.type === "element") scan(child);
  }
  scan(root);

  // 2. The root element and its drawing area.
  if (root.uri !== SVG_NS || root.local !== "svg") {
    issue(
      "NOT_SVG",
      root.local === "svg"
        ? "The <svg> element has no SVG namespace."
        : `The file is not an SVG drawing (its root element is <${root.name}>).`,
      root.local === "svg"
        ? 'Add xmlns="http://www.w3.org/2000/svg" to the <svg> element, or export the file again.'
        : "Choose an .svg file exported from a drawing program.",
      root,
    );
    return {
      issues,
      notes,
      viewBox: null,
      colors: [],
      shapes: [],
      width: 0,
      height: 0,
      parts: [],
      duration: 0,
    };
  }

  const attr = (el: XmlElement, name: string): string | undefined =>
    el.attributes.find((a) => a.uri === "" && a.local === name)?.value;

  let viewBox: ViewBox | null = null;
  const vbText = attr(root, "viewBox");
  if (vbText === undefined) {
    const w = attr(root, "width");
    const h = attr(root, "height");
    issue(
      "MISSING_VIEWBOX",
      "The <svg> element has no viewBox, so the drawing area is unknown.",
      w && h
        ? `Export again with the artboard as the viewBox, or add viewBox="0 0 ${parseFloat(w) || w} ${parseFloat(h) || h}" if that is the whole artboard.`
        : "Export again with the artboard as the viewBox (most programs do this by default).",
      root,
      "viewBox",
    );
  } else {
    const numbers = parseNumberList(vbText);
    if (!numbers || numbers.length !== 4 || numbers[2]! <= 0 || numbers[3]! <= 0) {
      issue(
        "INVALID_VIEWBOX",
        `The viewBox “${vbText}” is not four numbers with a positive width and height.`,
        'Export the file again so the viewBox matches the artboard, e.g. viewBox="0 0 24 24".',
        root,
        "viewBox",
      );
    } else {
      const [minX, minY, width, height] = numbers as [number, number, number, number];
      viewBox = { minX, minY, width, height };
    }
  }

  if (viewBox) {
    if (kind === "icon") {
      if (viewBox.width !== viewBox.height) {
        issue(
          "NOT_SQUARE",
          `An icon needs a square drawing area; this viewBox is ${viewBox.width} × ${viewBox.height}.`,
          "Make the artboard square (for example 24 × 24) and export again, or choose “Horizontal border” or “Repeating pattern” if this is a repeat unit.",
          root,
          "viewBox",
        );
      } else if (viewBox.width > TECHNICAL_LIMITS.maxIconGrid) {
        issue(
          "INVALID_VIEWBOX",
          `The icon's drawing area is ${viewBox.width} units wide; the limit is ${TECHNICAL_LIMITS.maxIconGrid}.`,
          "Use a smaller artboard, such as 24 × 24 or 48 × 48.",
          root,
          "viewBox",
        );
      }
    } else if (
      viewBox.width > TECHNICAL_LIMITS.maxRepeatUnitDimension ||
      viewBox.height > TECHNICAL_LIMITS.maxRepeatUnitDimension
    ) {
      issue(
        "INVALID_VIEWBOX",
        `The repeat unit is ${viewBox.width} × ${viewBox.height} units; the limit is ${TECHNICAL_LIMITS.maxRepeatUnitDimension} per side.`,
        "Use a smaller artboard for one repeat unit.",
        root,
        "viewBox",
      );
    }
  }

  // 3. Presentation properties of one element (attributes, then style).
  function declarations(el: XmlElement, isRoot: boolean): Map<string, Declaration> {
    const result = new Map<string, Declaration>();
    const geometry = GEOMETRY_ATTRIBUTES[el.local] ?? [];
    for (const a of el.attributes) {
      if (a.uri === XMLNS_NS || a.name === "xmlns") continue;
      if (a.uri === XML_NS || EDITOR_NAMESPACES.has(a.uri)) continue;
      if (a.uri === XLINK_NS) continue; // href is reported by the scan; the rest is inert.
      if (a.uri !== "") {
        issue(
          "UNSUPPORTED_ATTRIBUTE",
          `The attribute ${a.name} (namespace ${a.uri}) is not supported.`,
          "Export a plain SVG without program-specific data.",
          el,
          a.name,
        );
        continue;
      }
      const name = a.local;
      if (/^on/i.test(name) || name === "href" || /url\s*\(/i.test(a.value)) continue;
      if (name === "style" || name === "transform") continue;
      if (NEUTRAL_ATTRIBUTES.has(name) || name.startsWith("data-") || name.startsWith("aria-")) {
        continue;
      }
      if (geometry.includes(name) || (isRoot && ROOT_ATTRIBUTES.has(name))) continue;
      if (HANDLED_PROPERTIES.has(name)) {
        result.set(name, { value: a.value, from: name });
        continue;
      }
      if (isInertProperty(name)) continue;
      issue(
        "UNSUPPORTED_ATTRIBUTE",
        `The ${name} attribute is not supported on <${el.local}>.`,
        "Remove it, or export again with presentation attributes and without special effects.",
        el,
        name,
      );
    }
    const style = attr(el, "style");
    if (style !== undefined && !/url\s*\(/i.test(style)) {
      const text = style.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const part of text.split(";")) {
        if (part.trim() === "") continue;
        const colon = part.indexOf(":");
        const name = (colon < 0 ? part : part.slice(0, colon)).trim().toLowerCase();
        const value =
          colon < 0
            ? ""
            : part
                .slice(colon + 1)
                .replace(/!important\s*$/i, "")
                .trim();
        if (colon < 0 || name === "") {
          issue(
            "UNSUPPORTED_STYLE",
            `The style value “${part.trim()}” could not be read.`,
            "Export again with presentation attributes instead of inline styles.",
            el,
            "style",
          );
        } else if (HANDLED_PROPERTIES.has(name)) {
          result.set(name, { value, from: "style" });
        } else if (!isInertProperty(name)) {
          issue(
            "UNSUPPORTED_STYLE",
            `The style property ${name} is not supported.`,
            "Remove that styling, or export again with presentation attributes.",
            el,
            "style",
          );
        }
      }
    }
    return result;
  }

  function checkNonInherited(el: XmlElement, decl: Map<string, Declaration>): boolean {
    let visible = true;
    const display = decl.get("display")?.value.trim().toLowerCase();
    if (display === "none") {
      issue(
        "HIDDEN_CONTENT",
        "This content is hidden (display: none), so it would not draw.",
        "Delete hidden layers and objects before exporting, or make them visible if they belong in the drawing.",
        el,
        decl.get("display")?.from,
      );
      visible = false;
    }
    const opacity = decl.get("opacity");
    if (opacity) {
      const value = parseOpacity(opacity.value);
      if (value === null) {
        issue(
          "INVALID_VALUE",
          `opacity “${opacity.value}” is not a number.`,
          "Set opacity to 1.",
          el,
          opacity.from,
        );
      } else if (value < 1) {
        issue(
          "TRANSPARENCY",
          `Opacity is ${value}; an asset is drawn fully opaque in one color.`,
          "Set the layer or object opacity to 100 %.",
          el,
          opacity.from,
        );
      }
    }
    for (const name of ["clip-path", "mask", "filter"] as const) {
      const d = decl.get(name);
      if (d && d.value.trim().toLowerCase() !== "none") {
        issue(
          "UNSUPPORTED_STYLE",
          `${name} is not supported.`,
          "Remove the clipping, mask or effect, or apply it to the shapes before exporting.",
          el,
          d.from,
        );
      }
    }
    for (const name of ["marker", "marker-start", "marker-mid", "marker-end"] as const) {
      const d = decl.get(name);
      if (d && d.value.trim().toLowerCase() !== "none") {
        issue("UNSUPPORTED_STYLE", `${name} is not supported.`, "Remove line markers.", el, d.from);
      }
    }
    const blend = decl.get("mix-blend-mode");
    if (blend && blend.value.trim().toLowerCase() !== "normal") {
      issue(
        "UNSUPPORTED_STYLE",
        `Blend mode “${blend.value}” is not supported.`,
        "Use the normal blend mode.",
        el,
        blend.from,
      );
    }
    const isolation = decl.get("isolation");
    if (isolation && isolation.value.trim().toLowerCase() !== "auto") {
      issue("UNSUPPORTED_STYLE", "isolation is not supported.", "Remove it.", el, isolation.from);
    }
    const rendering = decl.get("shape-rendering");
    if (
      rendering &&
      !["auto", "geometricprecision"].includes(rendering.value.trim().toLowerCase())
    ) {
      issue(
        "UNSUPPORTED_STYLE",
        `shape-rendering “${rendering.value}” changes edge smoothing, which the renderer does not reproduce.`,
        "Remove the shape-rendering setting.",
        el,
        rendering.from,
      );
    }
    return visible;
  }

  function inherit(parent: Inherited, decl: Map<string, Declaration>, own: Matrix): Inherited {
    const pick = (name: string, current: string | null) => {
      const value = decl.get(name)?.value;
      return value === undefined || value.trim().toLowerCase() === "inherit" ? current : value;
    };
    if (decl.has("fill")) anyFillSet = true;
    return {
      fill: pick("fill", parent.fill),
      fillOpacity: pick("fill-opacity", parent.fillOpacity),
      fillRule: pick("fill-rule", parent.fillRule),
      stroke: pick("stroke", parent.stroke),
      strokeWidth: pick("stroke-width", parent.strokeWidth),
      strokeOpacity: pick("stroke-opacity", parent.strokeOpacity),
      visibility: pick("visibility", parent.visibility),
      color: pick("color", parent.color),
      matrix: multiply(parent.matrix, own),
    };
  }

  function ownTransform(el: XmlElement): Matrix | null {
    const text = attr(el, "transform");
    if (text === undefined) return IDENTITY;
    const m = parseTransform(text);
    if (!m) {
      issue(
        "UNSUPPORTED_TRANSFORM",
        `The transform “${text.slice(0, 80)}” could not be read.`,
        "Apply the transform to the shapes before exporting (Inkscape: Path › Object to Path; Illustrator: Object › Transform › Reset Bounding Box), or export again.",
        el,
        "transform",
      );
      return null;
    }
    return m;
  }

  /** The fill color of a shape, `null` when the fill draws nothing, `undefined` on error. */
  function resolveFill(el: XmlElement, state: Inherited): string | null | undefined {
    const paint = parsePaint(state.fill ?? "black");
    const opacity = parseOpacity(state.fillOpacity ?? "1");
    if (opacity === null) {
      issue(
        "INVALID_VALUE",
        `fill-opacity “${state.fillOpacity}” is not a number.`,
        "Set fill opacity to 100 %.",
        el,
        "fill-opacity",
      );
      return undefined;
    }
    switch (paint.kind) {
      case "none":
        return null;
      case "reference":
        return undefined; // reported by the scan
      case "unsupported":
        issue(
          "UNSUPPORTED_COLOR",
          `The fill color “${paint.text}” is not supported.`,
          "Use a hex color such as #8B5E34.",
          el,
          "fill",
        );
        return undefined;
      case "current-color": {
        const color = parsePaint(state.color ?? "");
        if (color.kind !== "color" || color.alpha !== 1) {
          issue(
            "UNSUPPORTED_COLOR",
            "The fill is currentColor, which depends on where the file is used.",
            "Set a fixed fill color such as #8B5E34.",
            el,
            "fill",
          );
          return undefined;
        }
        return opacity === 0 ? null : opacity < 1 ? transparency(el) : color.hex;
      }
      case "color": {
        if (paint.alpha === 0 || opacity === 0) return null;
        if (paint.alpha < 1 || opacity < 1) return transparency(el);
        return paint.hex;
      }
    }
  }

  function transparency(el: XmlElement): undefined {
    issue(
      "TRANSPARENCY",
      "The fill is partly transparent; an asset is drawn fully opaque in one color.",
      "Set the fill opacity to 100 % and use a solid color.",
      el,
      "fill-opacity",
    );
    return undefined;
  }

  function strokeActive(el: XmlElement, state: Inherited): boolean {
    if (state.stroke === null) return false;
    const paint = parsePaint(state.stroke);
    if (paint.kind === "none" || (paint.kind === "color" && paint.alpha === 0)) return false;
    const width = parseLength(state.strokeWidth ?? "1");
    if (width.ok && width.value === 0) return false;
    if (parseOpacity(state.strokeOpacity ?? "1") === 0) return false;
    issue(
      "STROKE",
      "The shape has a stroke (outline). Only filled shapes are supported, so the outline would be lost.",
      "Convert the stroke to a filled shape (Illustrator: Object › Path › Outline Stroke; Inkscape: Path › Stroke to Path; Figma: Outline stroke), then remove the stroke.",
      el,
      "stroke",
    );
    return true;
  }

  function length(el: XmlElement, name: string, fallback = 0): number | undefined {
    const text = attr(el, name);
    if (text === undefined) return fallback;
    const result = parseLength(text);
    if (result.ok) return result.value;
    issue(
      result.reason === "unit" ? "UNSUPPORTED_UNIT" : "INVALID_VALUE",
      result.reason === "unit"
        ? `${name}="${text}" uses a unit; only plain numbers (user units or px) are supported.`
        : `${name}="${text}" is not a number.`,
      "Export again with pixel or unitless coordinates.",
      el,
      name,
    );
    return undefined;
  }

  /** The corners of a subpath made of straight lines, in drawing units. */
  function cornersFrom(subpath: Subpath, m: Matrix): Point[] | null {
    const points = cornersOf(subpath);
    if (!points) return null;
    const out: Point[] = [];
    for (const [x, y] of points) {
      const [tx, ty] = apply(m, x, y);
      const p: Point = [round(tx), round(ty)];
      const last = out.at(-1);
      if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
    }
    const first = out[0];
    const last = out.at(-1);
    if (out.length > 1 && first && last && first[0] === last[0] && first[1] === last[1]) out.pop();
    return out;
  }

  /**
   * Straight-edged parts that neither cross nor touch inside each other, as
   * plain polygons. `null` when the shape needs the outline form instead.
   */
  function asPolygons(subpaths: readonly Subpath[], m: Matrix): Point[][] | null {
    const usable: Point[][] = [];
    for (const subpath of subpaths) {
      const points = cornersFrom(subpath, m);
      if (!points) return null;
      if (points.length < 3) continue;
      if (points.length > TECHNICAL_LIMITS.maxPolygonPoints || selfIntersects(points)) return null;
      // Checked after crossing outlines: a symmetric bow tie also has zero net area.
      if (area2(points) !== 0) usable.push(points);
    }
    if (usable.length > TECHNICAL_LIMITS.maxShapes) return null;
    for (let i = 0; i < usable.length; i += 1) {
      for (let j = i + 1; j < usable.length; j += 1) {
        if (overlaps(usable[i]!, usable[j]!)) return null;
      }
    }
    return usable;
  }

  function addPath(
    el: XmlElement,
    subpaths: readonly Subpath[],
    state: Inherited,
    color: string,
  ): void {
    const add = (shape: BorderShape) =>
      converted.push({ shape, color, element: label(el), line: el.line, part: currentPart });
    const nothing = () =>
      note("SKIPPED_INVISIBLE", "A shape with no area draws nothing, so it was not converted.", el);

    const polygons = asPolygons(subpaths, state.matrix);
    if (polygons) {
      if (polygons.length === 0) nothing();
      for (const points of polygons) add({ type: "polygon", points });
      return;
    }

    const loops = subpaths.flatMap((subpath) => toLoops(subpath, state.matrix));
    const segments = loops.reduce((sum, loop) => sum + loop.segments.length, 0);
    const { maxOutlineContours, maxOutlineSegments } = TECHNICAL_LIMITS;
    if (loops.length > maxOutlineContours || segments > maxOutlineSegments) {
      issue(
        "TOO_COMPLEX",
        loops.length > maxOutlineContours
          ? `A shape has ${loops.length} separate parts; the limit is ${maxOutlineContours}.`
          : `A shape has ${segments} points; the limit is ${maxOutlineSegments}.`,
        "Simplify the shape (Illustrator: Object › Path › Simplify; Inkscape: Path › Simplify) or split it into several shapes.",
        el,
      );
      return;
    }
    if (loops.some((loop) => !finite([loop.start, loop.segments]))) {
      issue("INVALID_VALUE", "A coordinate is too large.", "Export the file again.", el);
      return;
    }
    const rule: FillRule =
      state.fillRule?.trim().toLowerCase() === "evenodd" ? "evenodd" : "nonzero";
    const result = resolveContours(loops, rule);
    if (!result.ok) {
      if (result.reason === "self") {
        issue(
          "SELF_INTERSECTING",
          "The outline crosses itself (like a figure eight), so its parts would fill differently in the library.",
          "Unite the shape with itself so its outline no longer crosses (Illustrator: Pathfinder › Unite; Inkscape: Path › Union), or redraw it as separate shapes.",
          el,
        );
      } else {
        issue(
          "COMPOUND_PATH",
          "Parts of this path cross each other and leave an opening where they overlap.",
          "Unite the parts, or cut the opening out (Illustrator: Pathfinder › Unite or Minus Front; Inkscape: Path › Union or Difference), then export again.",
          el,
          "d",
        );
      }
      return;
    }
    if (result.contours.length === 0) {
      nothing();
      return;
    }
    if (result.skipped > 0) {
      note(
        "SKIPPED_INVISIBLE",
        "A part of this shape changes nothing (it has no area, or lies in an area that is already filled), so it was not converted.",
        el,
      );
    }
    add({ type: "outline", contours: result.contours });
  }

  function noteArc(el: XmlElement, what: string): void {
    note(
      "ARC_CONVERTED",
      `${what} was stored as curves that follow it to within 0.03 % of its radius.`,
      el,
    );
  }

  /** `rx` and `ry`: each follows the other when it is missing or `auto`. */
  function radii(el: XmlElement): [number, number] | undefined {
    const own = (name: string) => {
      const text = attr(el, name);
      return text === undefined || text.trim() === "auto" ? null : length(el, name);
    };
    const rx = own("rx");
    const ry = own("ry");
    if (rx === undefined || ry === undefined) return undefined;
    return [rx ?? ry ?? 0, ry ?? rx ?? 0];
  }

  function convertShape(el: XmlElement, state: Inherited): void {
    if (
      state.visibility &&
      ["hidden", "collapse"].includes(state.visibility.trim().toLowerCase())
    ) {
      issue(
        "HIDDEN_CONTENT",
        "This shape is hidden (visibility: hidden), so it would not draw.",
        "Delete hidden objects before exporting, or make them visible if they belong in the drawing.",
        el,
        "visibility",
      );
      return;
    }
    const stroke = strokeActive(el, state);
    const fill = resolveFill(el, state);
    if (fill === undefined) return;
    if (fill === null) {
      if (!stroke) {
        note(
          "SKIPPED_INVISIBLE",
          "A shape with no fill and no stroke draws nothing, so it was not converted.",
          el,
        );
      }
      return;
    }
    filled.push({ color: fill, element: label(el), line: el.line });
    if (stroke) return;
    const m = state.matrix;
    if (determinant(m) === 0) {
      issue(
        "UNSUPPORTED_TRANSFORM",
        "A transform flattens this shape to a line.",
        "Remove the scale of 0 from the object.",
        el,
        "transform",
      );
      return;
    }

    switch (el.local) {
      case "rect": {
        const x = length(el, "x");
        const y = length(el, "y");
        const w = length(el, "width");
        const h = length(el, "height");
        const corner = radii(el);
        if ([x, y, w, h].includes(undefined) || !corner) return;
        const [rx, ry] = corner;
        if (w! < 0 || h! < 0 || rx < 0 || ry < 0) {
          issue(
            "INVALID_VALUE",
            "A rectangle has a negative width, height or corner radius.",
            "Export the file again.",
            el,
          );
          return;
        }
        if (w === 0 || h === 0) {
          note(
            "SKIPPED_INVISIBLE",
            "A rectangle with no width or height draws nothing, so it was not converted.",
            el,
          );
          return;
        }
        if (rx > 0 && ry > 0) {
          noteArc(el, "A rounded corner");
          const path = roundedRectPath(x!, y!, w!, h!, Math.min(rx, w! / 2), Math.min(ry, h! / 2));
          addPath(el, [path], state, fill);
          return;
        }
        if (isAxisAligned(m)) {
          const [x1, y1] = apply(m, x!, y!);
          const [x2, y2] = apply(m, x! + w!, y! + h!);
          const left = round(Math.min(x1, x2));
          const top = round(Math.min(y1, y2));
          converted.push({
            shape: {
              type: "rect",
              x: left,
              y: top,
              width: round(Math.max(x1, x2) - left),
              height: round(Math.max(y1, y2) - top),
            },
            color: fill,
            element: label(el),
            line: el.line,
            part: currentPart,
          });
        } else {
          const corners: Subpath = {
            start: [x!, y!],
            segments: [
              ["L", x! + w!, y!],
              ["L", x! + w!, y! + h!],
              ["L", x!, y! + h!],
            ],
            closed: true,
          };
          addPath(el, [corners], state, fill);
        }
        return;
      }
      case "circle":
      case "ellipse": {
        const cx = length(el, "cx");
        const cy = length(el, "cy");
        const r = el.local === "circle" ? length(el, "r") : undefined;
        const size: [number, number] | undefined =
          el.local === "ellipse" ? radii(el) : r === undefined ? undefined : [r, r];
        if (cx === undefined || cy === undefined || !size) return;
        const [rx, ry] = size;
        if (rx < 0 || ry < 0) {
          issue(
            "INVALID_VALUE",
            `${el.local === "circle" ? "A circle" : "An ellipse"} has a negative radius.`,
            "Export the file again.",
            el,
            el.local === "circle" ? "r" : rx < 0 ? "rx" : "ry",
          );
          return;
        }
        if (rx === 0 || ry === 0) {
          note(
            "SKIPPED_INVISIBLE",
            `${el.local === "circle" ? "A circle" : "An ellipse"} with radius 0 draws nothing, so it was not converted.`,
            el,
          );
          return;
        }
        const scale = rx === ry ? uniformScale(m) : null;
        if (scale === null) {
          noteArc(el, "An ellipse");
          addPath(el, [ellipsePath(cx, cy, rx, ry)], state, fill);
          return;
        }
        const [tx, ty] = apply(m, cx, cy);
        converted.push({
          shape: { type: "circle", cx: round(tx), cy: round(ty), r: round(rx * scale) },
          color: fill,
          element: label(el),
          line: el.line,
          part: currentPart,
        });
        return;
      }
      case "polygon":
      case "polyline": {
        const numbers = parseNumberList(attr(el, "points") ?? "");
        if (!numbers || numbers.length % 2 !== 0) {
          issue(
            "INVALID_VALUE",
            "The points list is not a list of x, y pairs.",
            "Export the file again.",
            el,
            "points",
          );
          return;
        }
        const points: Point[] = [];
        for (let i = 0; i < numbers.length; i += 2) points.push([numbers[i]!, numbers[i + 1]!]);
        const [start, ...rest] = points;
        if (!start) return;
        const segments = rest.map(([x, y]) => ["L", x, y] as const);
        addPath(el, [{ start, segments: [...segments], closed: true }], state, fill);
        return;
      }
      case "line":
        note(
          "SKIPPED_INVISIBLE",
          "A line without a stroke draws nothing, so it was not converted.",
          el,
        );
        return;
      case "path": {
        const result = parsePath(attr(el, "d") ?? "");
        if (!result.ok) {
          issue(
            "INVALID_VALUE",
            `The path data could not be read: ${result.detail}.`,
            "Export the file again.",
            el,
            "d",
          );
          return;
        }
        if (result.subpaths.some((s) => !s.closed && s.segments.length >= 2)) {
          note(
            "CLOSED_AUTOMATICALLY",
            "An open path was closed, as SVG does when it fills a path.",
            el,
          );
        }
        if (result.arcs) noteArc(el, "An arc");
        addPath(el, result.subpaths, state, fill);
        return;
      }
    }
  }

  function textChildren(el: XmlElement): void {
    for (const child of el.children) {
      if (child.type === "text" && child.text.trim() !== "") {
        issue(
          "UNSUPPORTED_ELEMENT",
          `<${el.local}> contains loose text (“${child.text.trim().slice(0, 30)}”).`,
          "Remove the text; artwork must be shapes only.",
          el,
        );
        return;
      }
    }
  }

  function walk(el: XmlElement, parent: Inherited, isRoot: boolean): void {
    if (el.uri !== SVG_NS) {
      if (EDITOR_NAMESPACES.has(el.uri)) {
        note("IGNORED_EDITOR_DATA", `Editor data (${el.name}) was ignored; it never draws.`, el);
      } else if (el.uri !== XHTML_NS) {
        issue(
          "UNSUPPORTED_ELEMENT",
          `The element <${el.name}> is not part of SVG and is not supported.`,
          "Export a plain SVG without program-specific data.",
          el,
        );
      }
      return;
    }
    const local = el.local;
    if (DESCRIPTIVE.has(local)) {
      if (local === "metadata")
        note("IGNORED_EDITOR_DATA", "File metadata was ignored; it never draws.", el);
      return;
    }
    if (["script", "foreignObject", "image"].includes(local)) return; // reported by the scan
    if (local === "defs") {
      for (const child of el.children) {
        if (child.type === "element" && child.uri === SVG_NS) walkRefused(child);
      }
      return;
    }
    if (local === "svg" && !isRoot) {
      issue(
        "UNSUPPORTED_ELEMENT",
        "A nested <svg> element is not supported.",
        "Ungroup or flatten the artwork into one drawing before exporting.",
        el,
      );
      return;
    }
    if (local !== "svg" && local !== "g" && !SHAPES.has(local)) {
      walkRefused(el);
      return;
    }

    const decl = declarations(el, isRoot);
    if (!checkNonInherited(el, decl)) return;
    let own: Matrix | null = IDENTITY;
    if (isRoot) {
      if (attr(el, "transform") !== undefined) {
        issue(
          "UNSUPPORTED_TRANSFORM",
          "A transform on the <svg> element is not supported.",
          "Remove it and export again; transform the artwork inside the artboard instead.",
          el,
          "transform",
        );
        return;
      }
    } else {
      own = ownTransform(el);
      if (!own) return;
    }
    const state = inherit(parent, decl, own);
    textChildren(el);
    if (kind === "loader" && !isRoot && !parts.has(el) && hasMovement(el)) {
      issue(
        "INVALID_MOVEMENT",
        "Movement is set on something that is not a part. Only the top-level groups move.",
        "Move the data-motion and data-step attributes to the top-level group.",
        el,
      );
    }
    if (SHAPES.has(local)) {
      if (kind === "loader" && !currentPart) {
        issue(
          "UNGROUPED_SHAPE",
          "This shape is not in a group, so it is not clear how it moves.",
          "Put every shape in a named group. Shapes that stand still can be a group of their own.",
          el,
        );
      }
      convertShape(el, state);
      return;
    }
    if (parts.has(el)) currentPart = el;
    for (const child of el.children) {
      if (child.type === "element") walk(child, state, false);
    }
    if (parts.has(el)) currentPart = null;
  }

  /** The parts of a loader, with the movement the file gives them. */
  function readParts(): ConvertedPart[] {
    const names = new Set<string>();
    const read: ConvertedPart[] = [];
    for (const el of parts) {
      const shapes = converted.filter(({ part }) => part === el).length;
      if (shapes === 0) {
        if (hasMovement(el)) {
          issue(
            "INVALID_MOVEMENT",
            "This group moves but has no visible shapes.",
            "Draw something in the group, or delete it.",
            el,
          );
        }
        continue;
      }
      const name = attr(el, "id") ?? "";
      if (name.trim() === "" || names.has(name)) {
        issue(
          "UNNAMED_PART",
          name.trim() === "" ? "This group has no name." : `Two groups are called “${name}”.`,
          "Give every top-level group (layer) its own name in your drawing program, then export again.",
          el,
          "id",
        );
      }
      names.add(name);
      const step = attr(el, "data-step");
      if (step !== undefined && step !== "true" && step !== "false") {
        issue("INVALID_MOVEMENT", `data-step is "${step}".`, "Use true or false.", el, "data-step");
      }
      let motions: unknown;
      try {
        motions = JSON.parse(attr(el, "data-motion") ?? "[]");
      } catch {
        motions = null;
      }
      if (!Array.isArray(motions)) {
        issue(
          "INVALID_MOVEMENT",
          "data-motion is not a JSON list of movements.",
          "Set the movement again in Studio, or correct the list by hand.",
          el,
          "data-motion",
        );
        motions = [];
      }
      read.push({
        name,
        shapes,
        step: step === "true",
        motions: motions as unknown[],
        element: label(el),
        line: el.line,
      });
    }
    if (issues.length === 0 && read.length > 0 && read.every((p) => p.motions.length === 0)) {
      issue(
        "MISSING_MOVEMENT",
        "No part of the drawing moves.",
        "Choose a movement for at least one part.",
      );
    }
    return read;
  }

  function readDuration(): number {
    const text = attr(root, "data-duration");
    if (text === undefined) return DEFAULT_DURATION;
    const { minLoaderDuration: min, maxLoaderDuration: max } = TECHNICAL_LIMITS;
    const duration = /^\d{1,6}$/.test(text) ? Number(text) : 0;
    if (duration < min || duration > max) {
      issue(
        "INVALID_MOVEMENT",
        `The length of one cycle is "${text}".`,
        `Use a whole number of milliseconds from ${min} to ${max}.`,
        root,
        "data-duration",
      );
    }
    return duration;
  }

  function walkRefused(el: XmlElement): void {
    if (["script", "foreignObject", "image"].includes(el.local)) return;
    if (ANIMATION.has(el.local)) {
      issue(
        "UNSUPPORTED_ELEMENT",
        "Animation is not supported.",
        "Remove the animation; artwork is a still drawing.",
        el,
      );
      return;
    }
    const refused = REFUSED_ELEMENTS[el.local];
    if (refused) {
      issue(refused.code, refused.message, refused.fix, el);
      return;
    }
    if (DESCRIPTIVE.has(el.local)) return;
    issue(
      "UNSUPPORTED_ELEMENT",
      `The element <${el.local}> is not supported.`,
      "Use only filled shapes: rectangles, circles, ellipses, polygons and paths.",
      el,
    );
  }

  if (viewBox) {
    const start: Inherited = {
      fill: null,
      fillOpacity: null,
      fillRule: null,
      stroke: null,
      strokeWidth: null,
      strokeOpacity: null,
      visibility: null,
      color: null,
      matrix: [1, 0, 0, 1, -viewBox.minX, -viewBox.minY],
    };
    walk(root, start, true);
  }

  const loaderParts = kind === "loader" ? readParts() : [];
  const duration = kind === "loader" ? readDuration() : 0;

  const colors = [...new Set(filled.map((c) => c.color))];
  const width = viewBox?.width ?? 0;
  const height = viewBox?.height ?? 0;

  if (colors.length > 1) {
    const where = colors
      .map((color) => {
        const first = filled.find((c) => c.color === color)!;
        const count = filled.filter((c) => c.color === color).length;
        return `${color} (${count} shape${count === 1 ? "" : "s"}, first ${first.element} on line ${first.line})`;
      })
      .join("; ");
    issues.push({
      code: "MULTIPLE_COLORS",
      message: `The drawing uses ${colors.length} colors: ${where}. An asset has one color, chosen when it is used.`,
      fix: "Give every shape the same fill color. If the colors carry meaning, submit each color layer as its own asset.",
    });
  }

  if (viewBox) {
    for (const c of converted) {
      const [minX, minY, maxX, maxY] = shapeBounds(c.shape);
      // The same allowance for rounded curves as the library's validation.
      const t = c.shape.type === "outline" ? TECHNICAL_LIMITS.outlineEdgeTolerance : 0;
      if (minX < -t || minY < -t || maxX > width + t || maxY > height + t) {
        if (issues.length >= MAX_ISSUES) break;
        issues.push({
          code: "OUT_OF_BOUNDS",
          message: `This shape reaches outside the drawing area (0–${width} × 0–${height} after the viewBox): it spans x ${round(minX)} to ${round(maxX)}, y ${round(minY)} to ${round(maxY)}.`,
          fix: "Move the shape inside the artboard, or enlarge the artboard. Nothing is cropped or trimmed automatically.",
          element: c.element,
          line: c.line,
        });
      }
    }
  }

  if (converted.length > TECHNICAL_LIMITS.maxShapes) {
    issues.push({
      code: "TOO_COMPLEX",
      message: `The drawing has ${converted.length} shapes; the limit is ${TECHNICAL_LIMITS.maxShapes}.`,
      fix: "Merge shapes (Pathfinder › Unite) or simplify the drawing.",
    });
  }

  const segmentTotal = converted.reduce(
    (sum, { shape }) =>
      shape.type === "outline"
        ? sum + shape.contours.reduce((n, c) => n + c.segments.length, 0)
        : sum,
    0,
  );
  if (segmentTotal > TECHNICAL_LIMITS.maxOutlineSegments && converted.length > 1) {
    issues.push({
      code: "TOO_COMPLEX",
      message: `The curved shapes have ${segmentTotal} points together; the limit is ${TECHNICAL_LIMITS.maxOutlineSegments}.`,
      fix: "Simplify the drawing (Illustrator: Object › Path › Simplify; Inkscape: Path › Simplify).",
    });
  }

  if (viewBox && converted.length === 0 && issues.length === 0) {
    issues.push({
      code: "EMPTY",
      message: "The file has no visible filled shapes.",
      fix: "Check that the artwork is filled (not only outlined) and not hidden, then export again.",
    });
  }

  if (!anyFillSet && converted.length > 0) {
    notes.push({
      code: "DEFAULT_FILL",
      message: "No fill color is set in the file, so SVG's default black applies.",
    });
  }

  return {
    issues,
    notes,
    viewBox,
    colors,
    shapes: converted.map((c) => c.shape),
    width,
    height,
    parts: loaderParts,
    duration,
  };
}

function finite(value: unknown): boolean {
  if (Array.isArray(value)) return value.every(finite);
  return typeof value !== "number" || Number.isFinite(value);
}

export type { XmlNode };
