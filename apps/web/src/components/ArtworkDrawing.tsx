import { useTranslations } from "next-intl";
import { useMemo, type ReactNode } from "react";
import { renderDrawing, type Drawing } from "kbach-khmer";
import { MAX_MARKERS, drawingParts, neighborsOf, type Repeat } from "../lib/drawing-view";
import { useDrawingSummary } from "./useDrawingSummary";

/** Lines and dots keep their size on screen at any zoom. */
const FIXED = { fill: "none", vectorEffect: "non-scaling-stroke" } as const;

function Dots({
  d,
  size,
  round = false,
}: {
  readonly d: string;
  readonly size: number;
  readonly round?: boolean;
}) {
  const cap = round ? "round" : "square";
  return (
    <>
      <path {...FIXED} d={d} strokeLinecap={cap} strokeWidth={size} className="stroke-fg" />
      {round ? null : (
        <path
          {...FIXED}
          d={d}
          strokeLinecap={cap}
          strokeWidth={size - 3}
          className="stroke-canvas"
        />
      )}
    </>
  );
}

/** A plain address for `<image>`; the library's `dataUrl` is wrapped in CSS `url()`. */
const svgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

const CENTER_DASH = "10 3 2 3";
const EDGE_DASH = "4 3";

function Key({ children, label }: { readonly children: ReactNode; readonly label: string }) {
  return (
    <li className="flex items-center gap-2">
      <svg viewBox="0 0 24 12" width={24} height={12} aria-hidden="true">
        {children}
      </svg>
      {label}
    </li>
  );
}

/**
 * How the artwork is drawn: its outline, points, curve handles and center
 * lines, and where a border or pattern repeats. All of it comes from the asset's own
 * geometry; the tint underneath is the library's normal rendering.
 */
export function ArtworkDrawing({
  drawing,
  repeat,
  name,
  color,
}: {
  readonly drawing: Drawing;
  /** Whether the drawing is one repeat unit, and which way it repeats. */
  readonly repeat: Repeat;
  readonly name: string;
  readonly color: string;
}) {
  const t = useTranslations("catalog.drawing");
  const describe = useDrawingSummary();
  const { width, height, shapes } = drawing;
  const parts = useMemo(() => drawingParts(shapes), [shapes]);
  const image = useMemo(
    () => svgUrl(renderDrawing({ width, height, shapes }, { color }).svg),
    [shapes, width, height, color],
  );

  // Room for the center lines, and for part of the neighboring repeats.
  const pad = Math.max(width, height) * 0.06;
  const repeats = repeat !== "once";
  const side = repeats ? width * 0.3 : pad;
  const above = repeat === "area" ? height * 0.3 : pad;
  const summary = describe(parts);
  const markers = parts.counts.points + parts.counts.handles;
  const crowded = markers > 120;
  const showMarkers = markers <= MAX_MARKERS;

  return (
    <div className="grid justify-items-center gap-4 px-4">
      <svg
        className="art-drawing"
        viewBox={`${-side} ${-above} ${width + 2 * side} ${height + 2 * above}`}
        role="img"
        aria-label={t("label", { name, summary })}
      >
        {neighborsOf(repeat).map(([x, y]) => (
          <g key={`${x} ${y}`} opacity={0.4} transform={`translate(${x * width} ${y * height})`}>
            <image href={image} width={width} height={height} opacity={0.3} />
            <path {...FIXED} d={parts.outline} strokeWidth={1} className="stroke-fg" />
          </g>
        ))}
        <image href={image} width={width} height={height} opacity={0.3} />
        <path
          {...FIXED}
          d={`M${width / 2} ${-pad}V${height + pad}M${-pad} ${height / 2}H${width + pad}`}
          strokeWidth={1}
          strokeDasharray={CENTER_DASH}
          className="stroke-fg-muted"
        />
        <path
          {...FIXED}
          d={
            repeat === "row"
              ? `M0 ${-pad}V${height + pad}M${width} ${-pad}V${height + pad}`
              : `M0 0H${width}V${height}H0Z`
          }
          strokeWidth={repeats ? 1.5 : 1}
          strokeDasharray={EDGE_DASH}
          className={repeats ? "stroke-fg" : "stroke-fg-muted"}
        />
        <path
          {...FIXED}
          d={parts.outline}
          strokeWidth={1.5}
          strokeLinejoin="round"
          className="stroke-fg"
        />
        {showMarkers ? (
          <>
            <path {...FIXED} d={parts.handles} strokeWidth={1} className="stroke-fg-muted" />
            <Dots d={parts.controls} size={crowded ? 3 : 5} round />
            <Dots d={parts.points} size={crowded ? 5 : 7} />
          </>
        ) : null}
      </svg>
      <div className="grid justify-items-center gap-1 text-center text-small text-fg-muted">
        <ul className="m-0 flex list-none flex-wrap justify-center gap-x-4 gap-y-1 p-0">
          {showMarkers ? (
            <Key label={t("point")}>
              <Dots d="M12 6h0" size={7} />
            </Key>
          ) : null}
          {showMarkers && parts.counts.handles > 0 ? (
            <Key label={t("handle")}>
              <path d="M4 6H20" className="stroke-fg-muted" />
              <Dots d="M20 6h0" size={5} round />
            </Key>
          ) : null}
          <Key label={t("center")}>
            <path d="M0 6H24" strokeDasharray={CENTER_DASH} className="stroke-fg-muted" />
          </Key>
          <Key label={repeats ? t("repeatEdge") : t("area")}>
            <path
              d="M0 6H24"
              strokeWidth={repeats ? 1.5 : 1}
              strokeDasharray={EDGE_DASH}
              className={repeats ? "stroke-fg" : "stroke-fg-muted"}
            />
          </Key>
        </ul>
        <p className="m-0">
          {showMarkers ? t("note", { summary }) : t("noteCrowded", { summary })}
        </p>
      </div>
    </div>
  );
}
