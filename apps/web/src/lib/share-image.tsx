/**
 * Link preview images (Open Graph) and the touch icon. They are drawn by
 * `ImageResponse`, which has no access to the page's CSS, so the few values it
 * needs repeat design/tokens.css here.
 */
import { ImageResponse } from "next/og";
import {
  KbachKhmerError,
  exportBorderSvg,
  exportPatternSvg,
  renderDrawing,
  renderIcon,
} from "kbach-khmer";
import type { CatalogEntry } from "./catalog";
import { stillLoader } from "./loader-art";

export const SHARE_SIZE = { width: 1200, height: 630 };
const PAPER = "#fdfdfc"; // --neutral-1
const INK = "#201e1b"; // --neutral-12
const MUTED = "#5f5a54"; // --neutral-11
const STRIP_HEIGHT = 210;

const PETAL = "M0 -32C-2 -27 -14 -19 0 -7C14 -19 2 -27 0 -32Z";

function Mark({ size }: { readonly size: number }) {
  return (
    <svg width={size} height={size} viewBox="-32 -32 64 64" fill={INK}>
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d={PETAL} transform={`rotate(${45 * i})`} />
      ))}
    </svg>
  );
}

function dataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function Artwork({ entry, color }: { readonly entry: CatalogEntry; readonly color: string }) {
  if (entry.kind === "icon") {
    const { svg } = renderIcon(entry.asset, { color });
    return (
      // eslint-disable-next-line @next/next/no-img-element -- drawn into an image, not a page
      <img src={dataUrl(svg)} width={300} height={300} alt="" style={{ marginLeft: 64 }} />
    );
  }
  if (entry.kind === "loader") {
    const { width, height } = entry.asset.area;
    const scale = Math.min((SHARE_SIZE.width - 128) / width, 300 / height);
    return (
      // eslint-disable-next-line @next/next/no-img-element -- drawn into an image, not a page
      <img
        src={dataUrl(stillLoader(entry.asset, { color }))}
        width={Math.round(width * scale)}
        height={Math.round(height * scale)}
        alt=""
        style={{ marginLeft: 64 }}
      />
    );
  }
  // A border: whole tiles at the strip's height, a little wider than the image.
  // A pattern: two rows in the strip.
  const { width, height } = entry.asset.repeatUnit;
  const tiles = Math.ceil(SHARE_SIZE.width / (STRIP_HEIGHT * (width / height)));
  const { min, max } = entry.asset.motifSize;
  const motifSize = (wanted: number) => Math.min(Math.max(wanted, min), max);
  const isPattern = entry.kind === "pattern";
  let svg: string;
  try {
    svg = isPattern
      ? exportPatternSvg(entry.asset, {
          color,
          motifSize: motifSize((STRIP_HEIGHT / 2) * (width / height)),
          width: SHARE_SIZE.width,
          height: STRIP_HEIGHT,
        }).svg
      : exportBorderSvg(entry.asset, {
          color,
          motifSize: motifSize(48),
          width: motifSize(48) * tiles,
        }).svg;
  } catch (error) {
    if (!(error instanceof KbachKhmerError && error.code === "EXPORT_TOO_LARGE")) throw error;
    // Too detailed to repeat across the image: show one repeat unit instead.
    const tile = renderDrawing({ width, height, shapes: entry.asset.shapes }, { color });
    return (
      // eslint-disable-next-line @next/next/no-img-element -- drawn into an image, not a page
      <img
        src={dataUrl(tile.svg)}
        width={Math.round(STRIP_HEIGHT * (width / height))}
        height={STRIP_HEIGHT}
        alt=""
        style={{ marginLeft: 64 }}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- drawn into an image, not a page
    <img
      src={dataUrl(svg)}
      width={isPattern ? SHARE_SIZE.width : Math.round(STRIP_HEIGHT * (width / height) * tiles)}
      height={STRIP_HEIGHT}
      alt=""
    />
  );
}

export function shareImage({
  title,
  note,
  entry,
  color,
}: {
  readonly title: string;
  readonly note: string;
  readonly entry: CatalogEntry;
  readonly color: string;
}): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: PAPER,
        color: INK,
        paddingTop: 56,
        paddingBottom: 56,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16, paddingLeft: 64 }}>
        <Mark size={44} />
        <span style={{ fontSize: 32 }}>KhmerCanvas</span>
      </div>
      <Artwork entry={entry} color={color} />
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          padding: "0 64px",
          gap: 48,
        }}
      >
        <span
          style={{
            fontSize: 68,
            lineHeight: 1.05,
            letterSpacing: "-0.04em",
            maxWidth: 740,
            whiteSpace: "pre-wrap",
          }}
        >
          {title}
        </span>
        <span style={{ fontSize: 26, color: MUTED, flexShrink: 0 }}>{note}</span>
      </div>
    </div>,
    SHARE_SIZE,
  );
}

export function touchIcon(size: number): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: PAPER,
      }}
    >
      <Mark size={Math.round(size * 0.68)} />
    </div>,
    { width: size, height: size },
  );
}
