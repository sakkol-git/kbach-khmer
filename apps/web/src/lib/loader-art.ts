/** Loading animations as pictures: the still ones, and the drawing with every repeat. */
import {
  TECHNICAL_LIMITS,
  renderLoader,
  type BorderShape,
  type Drawing,
  type LoaderAsset,
  type LoaderPart,
  type RenderLoaderOptions,
} from "kbach-khmer";

/** A loader as it stands still, for a picture that cannot move or should not. */
export function stillLoader(asset: LoaderAsset, options: RenderLoaderOptions = {}): string {
  // The movement is only in the <style> element and in style attributes.
  return renderLoader(asset, options)
    .svg.replace(/<style>.*?<\/style>/s, "")
    .replace(/ (?:style|class)="[^"]*"/g, "");
}

function moved(shape: BorderShape, dx: number): BorderShape {
  // The package's own precision, so an edge stays where it was drawn.
  const right = (x: number) => Number((x + dx).toFixed(4));
  switch (shape.type) {
    case "rect":
      return { ...shape, x: right(shape.x) };
    case "circle":
      return { ...shape, cx: right(shape.cx) };
    case "polygon":
      return { ...shape, points: shape.points.map(([x, y]) => [right(x), y] as const) };
    case "outline":
      return {
        ...shape,
        contours: shape.contours.map((contour) => ({
          ...contour,
          start: [right(contour.start[0]), contour.start[1]] as const,
          segments: contour.segments.map((segment) =>
            segment[0] === "L"
              ? (["L", right(segment[1]), segment[2]] as const)
              : ([
                  "C",
                  right(segment[1]),
                  segment[2],
                  right(segment[3]),
                  segment[4],
                  right(segment[5]),
                  segment[6],
                ] as const),
          ),
        })),
      };
  }
}

/** A part's shapes, with the whole repeats of a part that runs along the drawing. */
function repeated({ shapes, motions }: LoaderPart, width: number): readonly BorderShape[] {
  const run = motions.find((motion) => motion.type === "run");
  if (!run) return shapes;
  const times = Math.max(1, Math.floor(width / run.distance + 1e-6));
  return Array.from({ length: times }, (_, i) =>
    i === 0 ? shapes : shapes.map((shape) => moved(shape, i * run.distance)),
  ).flat();
}

const segments = (shapes: readonly BorderShape[]) =>
  shapes.reduce(
    (sum, shape) =>
      shape.type === "outline"
        ? sum + shape.contours.reduce((all, contour) => all + contour.segments.length, 0)
        : sum,
    0,
  );

/** The whole loader as one drawing. */
export function loaderDrawing({ area, parts }: LoaderAsset): Drawing {
  const all = parts.flatMap((part) => repeated(part, area.width));
  const { maxShapes, maxOutlineSegments } = TECHNICAL_LIMITS;
  // A drawing has limits that a loader's repeats do not count towards.
  const fits = all.length <= maxShapes && segments(all) <= maxOutlineSegments;
  return { ...area, shapes: fits ? all : parts.flatMap(({ shapes }) => shapes) };
}

/** Widths to choose from: around the loader's own, in steps of 8 pixels. */
export function loaderWidths({ size }: LoaderAsset): number[] {
  const near = [0.5, 1.5, 2].map((times) => Math.round((size.default * times) / 8) * 8);
  return [...new Set([size.default, ...near])]
    .filter((width) => width >= size.min && width <= size.max)
    .sort((a, b) => a - b);
}
