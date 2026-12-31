import type { LoaderAsset, LoaderMotion, LoaderPart } from "./contract.js";
import { KbachKhmerError, shown } from "./errors.js";
import { escapeXmlAttribute, formatNumber as n, toCssDataUrl } from "./format.js";
import { readOptions, resolveColor, resolveLabel, resolveWhole } from "./options.js";
import { SVG_NAMESPACE, pathElement, shapesPath } from "./svg.js";
import { validateLoaderAsset } from "./validate.js";

/** Options accepted by {@link renderLoader}. */
export interface RenderLoaderOptions {
  /**
   * Rendered width: a whole number of CSS pixels within the asset's
   * `size.min`–`size.max` range. The height follows from the drawing.
   */
  size?: number | undefined;
  /** Foreground color as `#RRGGBB`. Defaults to the asset's default color. */
  color?: string | undefined;
  /** Length of one cycle: whole milliseconds within the asset's `duration` range. */
  duration?: number | undefined;
  /**
   * How much is done, from 0 to 100. The loader then stands still and its steps
   * turn solid in order. Only for loaders with progress steps. Leave it out
   * while the amount is not known.
   */
  value?: number | undefined;
  /**
   * Accessible name. When set, the SVG gets `role="progressbar"`, this
   * `aria-label` and the value. When omitted, the SVG is marked
   * `aria-hidden="true"`, which suits a loader beside a text such as “Loading”.
   */
  label?: string | undefined;
}

/** Result of {@link renderLoader}: one standalone SVG that moves by itself. */
export interface LoaderRender {
  readonly assetId: string;
  readonly revision: string;
  /** Normalized lowercase `#rrggbb` color used in the output. */
  readonly color: string;
  /** Rendered width in CSS pixels, the same as `width`. */
  readonly size: number;
  readonly width: number;
  /** Rendered height in CSS pixels, with at most 4 decimal places. */
  readonly height: number;
  /** Length of one cycle in milliseconds. */
  readonly duration: number;
  /** The progress shown, or `null` for an endless loader. */
  readonly value: number | null;
  /** Standalone SVG document. */
  readonly svg: string;
  /**
   * The same SVG as a self-contained CSS `url("data:...")` value, for example
   * for `background-image`. It is not an address: for an `<img>`, use
   * `data:image/svg+xml,${encodeURIComponent(svg)}`.
   */
  readonly dataUrl: string;
  readonly mimeType: "image/svg+xml";
  /** Suggested deterministic file name, e.g. `krama-loader_study-1_64px.svg`. */
  readonly fileName: string;
}

/** Opacity of a step that is still to come. */
const WAITING = 0.2;

/**
 * One rule per kind of motion, the same for every loader. The numbers are
 * custom properties on the moving group, so any number of loaders can share a
 * page: they repeat these rules and never replace them with others.
 */
const KEYFRAMES: Record<LoaderMotion["type"], string> = {
  turn: "to{transform:rotate(var(--a))}",
  run: "to{transform:translate(var(--a))}",
  swing: "0%,100%{transform:rotate(var(--a))}50%{transform:rotate(var(--b))}",
  grow: "0%,100%{transform:scale(var(--a))}50%{transform:scale(1)}",
  shift: "0%,100%{transform:translate(0px,0px)}50%{transform:translate(var(--a),var(--b))}",
  fade: "0%,100%{opacity:var(--a)}50%{opacity:1}",
  trail: "0%{opacity:1}100%{opacity:var(--a)}",
};

/** With less motion, the parts rest and the whole drawing slowly fades. */
const LESS_MOTION =
  "@keyframes kbach-rest{50%{opacity:.45}}" +
  "@media (prefers-reduced-motion:reduce){" +
  ".kbach-loader g{animation:none!important}" +
  ".kbach-loader{animation:kbach-rest 4s ease-in-out infinite}}";

function motionStyle(motion: LoaderMotion): string {
  const values: string[] = [];
  let easing = "ease-in-out";
  switch (motion.type) {
    case "turn":
      values.push(`--a:${n(motion.turns * 360)}deg`);
      easing = "linear";
      break;
    case "run":
      values.push(`--a:${n(motion.direction === "right" ? motion.distance : -motion.distance)}px`);
      easing = "linear";
      break;
    case "swing":
      values.push(`--a:${n(motion.from)}deg`, `--b:${n(motion.to)}deg`);
      break;
    case "shift":
      values.push(`--a:${n(motion.x)}px`, `--b:${n(motion.y)}px`);
      break;
    default:
      values.push(`--a:${n(motion.from)}`);
      if (motion.type === "trail") easing = "ease-out";
  }
  if ("center" in motion) {
    values.push(`transform-origin:${n(motion.center[0])}px ${n(motion.center[1])}px`);
  }
  const times = "times" in motion ? motion.times : 1;
  const cycle = "var(--kbach-duration)";
  const length = times === 1 ? cycle : `calc(${cycle}/${times})`;
  // A negative delay starts the part inside its movement, never late.
  const start =
    "phase" in motion && motion.phase > 0 ? ` calc(${cycle}*${n(-motion.phase / times)})` : "";
  values.push(`animation:kbach-${motion.type} ${length} ${easing}${start} infinite`);
  return values.join(";");
}

/**
 * One path with every shape of the part. A running part is repeated over the
 * width, with one more repeat on the side it comes from. They are all in one
 * path, so no line shows where they meet.
 */
function partPath({ shapes, motions }: LoaderPart, color: string, width: number): string {
  const run = motions.find((motion) => motion.type === "run");
  if (!run) return pathElement(color, shapesPath(shapes, { dx: 0, dy: 0, scale: 1 }));
  const first = run.direction === "right" ? -1 : 0;
  const repeats = Array.from({ length: Math.ceil(width / run.distance) + 1 }, (_, i) =>
    shapesPath(shapes, { dx: (first + i) * run.distance, dy: 0, scale: 1 }),
  );
  return pathElement(color, repeats.join(""));
}

function movingPart(part: LoaderPart, color: string, width: number): string {
  return part.motions.reduce(
    (inner, motion) => `<g style="${motionStyle(motion)}">${inner}</g>`,
    partPath(part, color, width),
  );
}

function still({ area, parts }: LoaderAsset, color: string, value: number): string {
  const steps = parts.filter(({ step }) => step).length;
  const reached = (value / 100) * steps;
  let index = 0;
  return parts
    .map((part) => {
      const path = partPath(part, color, area.width);
      if (!part.step) return path;
      const done = Math.min(Math.max(reached - index, 0), 1);
      index += 1;
      return done === 1 ? path : `<g opacity="${n(WAITING + (1 - WAITING) * done)}">${path}</g>`;
    })
    .join("");
}

function resolveValue(asset: LoaderAsset, value: unknown): number | null {
  if (value === undefined) return null;
  if (!asset.parts.some(({ step }) => step)) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.value",
      `is not supported by loader "${asset.id}", which has no progress steps`,
    );
  }
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 100) {
    throw new KbachKhmerError(
      "INVALID_OPTION",
      "options.value",
      `must be a number from 0 to 100; received ${shown(value)}`,
    );
  }
  return value;
}

/**
 * Render a loader as one standalone SVG. Without a `value` it moves by itself,
 * with CSS inside the SVG: no script, id or external reference. It moves the
 * same way inline, in an `<img>` and as a CSS background, and it rests when
 * the reader's system asks for less motion.
 *
 * With a `value` it is a still picture of that much progress. Render it again
 * when the value changes.
 *
 * Pure and deterministic, with no DOM or global state.
 *
 * @throws {KbachKhmerError} for an invalid asset or invalid/unknown options.
 */
export function renderLoader(asset: LoaderAsset, options?: RenderLoaderOptions): LoaderRender {
  const valid = validateLoaderAsset(asset);
  const opts = readOptions(options, ["size", "color", "duration", "value", "label"]);
  const owner = `loader "${valid.id}"`;
  const width = resolveWhole(opts.size, "size", valid.size, "CSS pixels", owner);
  const duration = resolveWhole(opts.duration, "duration", valid.duration, "milliseconds", owner);
  const color = resolveColor(valid, opts.color);
  const value = resolveValue(valid, opts.value);
  const label = resolveLabel(opts.label);

  const { area, parts } = valid;
  const height = Number(n((width * area.height) / area.width));
  const a11y =
    label === undefined
      ? `aria-hidden="true"`
      : `role="progressbar" aria-label="${escapeXmlAttribute(label)}" aria-valuemin="0" aria-valuemax="100"` +
        (value === null ? "" : ` aria-valuenow="${n(value)}"`);
  const types = [...new Set(parts.flatMap(({ motions }) => motions.map(({ type }) => type)))];
  const rules = types.map((type) => `@keyframes kbach-${type}{${KEYFRAMES[type]}}`).join("");
  const open = `<svg xmlns="${SVG_NAMESPACE}" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(area.width)} ${n(area.height)}" ${a11y}`;
  const svg =
    value === null
      ? `${open} class="kbach-loader" style="--kbach-duration:${n(duration)}ms;overflow:hidden">` +
        `<style>${rules}${LESS_MOTION}</style>` +
        parts.map((part) => movingPart(part, color, area.width)).join("") +
        `</svg>`
      : `${open}>${still(valid, color, value)}</svg>`;

  return Object.freeze({
    assetId: valid.id,
    revision: valid.revision,
    color,
    size: width,
    width,
    height,
    duration,
    value,
    svg,
    dataUrl: toCssDataUrl(svg),
    mimeType: "image/svg+xml",
    fileName: `${valid.id}_${valid.revision}_${width}px${value === null ? "" : `_${n(value)}pct`}.svg`,
  });
}
