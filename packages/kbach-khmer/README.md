# kbach-khmer

A framework-independent JavaScript library that draws repeating borders and
icons as SVG and CSS, from plain, validated data. It is made for Khmer ornament
in digital interfaces.

> **Early release. It contains no Khmer artwork yet.** The seven assets inside
> are plain geometric test samples. They are not Khmer artwork and have not been
> culturally reviewed. Before 1.0, a minor version may change the API.

- ESM only, with TypeScript declarations.
- No runtime dependencies. No React, Vue, DOM, network or backend dependency.
- No import side effects: nothing touches the DOM, injects CSS or reads globals.
- Works in browsers, in Node.js ≥ 22.12 and during server rendering.
- Assets are plain data bundled with the package, so rendering never contacts
  a catalog server.

## Install

```bash
npm install kbach-khmer
```

## Entry points

| Import path                                 | Contents                                                          |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `kbach-khmer`                               | Public API: rendering, export, validation, errors and types       |
| `kbach-khmer/fixtures/dev-geometric-border` | `devGeometricBorder` — **development fixture only**               |
| `kbach-khmer/fixtures/dev-stepped-border`   | `devSteppedBorder` — **development fixture only**                 |
| `kbach-khmer/fixtures/dev-dotted-border`    | `devDottedBorder` — **development fixture only**                  |
| `kbach-khmer/fixtures/dev-curved-border`    | `devCurvedBorder` — **development fixture only**                  |
| `kbach-khmer/fixtures/dev-doorway`          | `devDoorway` (icon): **development fixture only**                 |
| `kbach-khmer/fixtures/dev-book`             | `devBook` (icon): **development fixture only**                    |
| `kbach-khmer/fixtures/dev-woven-tile`       | `devWovenTile` (icon): **development fixture only**               |
| `kbach-khmer/release-manifest.json`         | The released assets: revision, credits, reuse terms and checksums |

Each released asset has its own subpath, `kbach-khmer/assets/<asset-id>`. No
asset has been released yet. Other paths inside the package are not importable.

## Usage

```js
import { renderBorder } from "kbach-khmer";
// Development fixture — test geometry, NOT Khmer artwork.
import { devGeometricBorder } from "kbach-khmer/fixtures/dev-geometric-border";

const border = renderBorder(devGeometricBorder, {
  color: "#8B5E34",
  motifSize: 48,
});

element.style.backgroundImage = border.backgroundImage;
element.style.backgroundRepeat = border.backgroundRepeat; // "repeat-x"
element.style.backgroundSize = border.backgroundSize; // "48px 20px"
element.style.backgroundPosition = border.backgroundPosition; // "left top"
element.style.height = border.height; // "16px"
element.setAttribute("aria-hidden", "true"); // the border is decorative
```

Or use the declaration block directly, for example in server-rendered HTML:

```js
const css = `.page-border { ${border.cssText} }`;
```

Export a complete border as a standalone SVG file:

```js
import { exportBorderSvg } from "kbach-khmer";

const file = exportBorderSvg(devGeometricBorder, { color: "#8B5E34", width: 1280 });
// file.svg       — complete SVG document, 1280 × 16 px
// file.fileName  — "dev-geometric-border_dev-1_1280x16.svg"
// file.mimeType  — "image/svg+xml"
```

## API

### `renderBorder(asset, options?) → BorderRender`

Renders **one repeat tile** and the CSS values that repeat it horizontally.

| Option      | Type     | Default              | Rule                                                                                                                              |
| ----------- | -------- | -------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `color`     | `string` | asset default color  | Exactly `#RRGGBB` hex (case-insensitive). Named colors, `#RGB`, alpha and functional notations are not supported in this version. |
| `motifSize` | `number` | asset default (`48`) | Width of **one repeat unit in CSS pixels**. Finite, fractions allowed, within the asset's `motifSize.min`–`max`.                  |

Height is always derived from the repeat unit's aspect ratio:
`tileHeight = motifSize × repeatUnit.height / repeatUnit.width`.

| Result field              | Meaning                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| `assetId`, `revision`     | Identity of the rendered asset revision                                                     |
| `color`                   | Normalized lowercase `#rrggbb`                                                              |
| `motifSize`               | The motif size used                                                                         |
| `tileWidth`, `tileHeight` | Size of one tile in CSS pixels (unrounded numbers)                                          |
| `tileSvg`                 | Standalone SVG markup for a **single tile**                                                 |
| `backgroundImage`         | `url("data:image/svg+xml,…")`: self-contained tile with a little transparent space below it |
| `backgroundRepeat`        | `"repeat-x"`                                                                                |
| `backgroundSize`          | Size of that image, e.g. `"47.3px 20px"` (at most 4 decimal places)                         |
| `backgroundPosition`      | `"left top"`                                                                                |
| `height`                  | Suggested element height for exactly one row, e.g. `"16px"`                                 |
| `cssText`                 | All of the above as one CSS declaration block                                               |

The space below the drawing stops browsers from showing a faint line above or
below a border that is scaled or printed. `height` hides it, so use
`backgroundImage`, `backgroundSize` and `height` together. If you set your own
background size, such as `auto 100%`, make the image from `tileSvg` instead.

### `exportBorderSvg(asset, options) → BorderSvgExport`

Exports a **complete border** at explicit pixel dimensions, as opposed to the
single tile from `renderBorder`. Repeat units start at the left edge, exactly
as in the CSS output, and the last unit is clipped where the width ends.

| Option      | Type     | Required | Rule                                                         |
| ----------- | -------- | -------- | ------------------------------------------------------------ |
| `color`     | `string` | no       | As for `renderBorder`                                        |
| `motifSize` | `number` | no       | As for `renderBorder`                                        |
| `width`     | `number` | yes      | Whole pixels, 1–8192                                         |
| `height`    | `number` | no       | Whole pixels, 1–8192. Defaults to the tile height rounded up |

The result contains `svg`, `width`, `height`, `tileCount`, `tileWidth`,
`tileHeight`, `color`, `motifSize`, `assetId`, `revision`, `mimeType` and a
deterministic `fileName`. The SVG declares the SVG namespace, `width`,
`height` and `viewBox`, and has no `id` attributes or external references.

PNG export is intentionally not part of the core library. It needs a browser
canvas, so it lives in the website playground (`apps/web`).

### `renderIcon(asset, options?) → IconRender`

Renders a square icon as one standalone SVG.

```js
import { renderIcon } from "kbach-khmer";
import { devDoorway } from "kbach-khmer/fixtures/dev-doorway";

const { svg } = renderIcon(devDoorway, { size: 24, color: "#8B5E34" });
```

| Option  | Type     | Default             | Rule                                                                                             |
| ------- | -------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `size`  | `number` | asset default       | Whole CSS pixels, within the asset's `size.min`–`max`                                            |
| `color` | `string` | asset default color | As for `renderBorder`                                                                            |
| `label` | `string` | none                | Accessible name, at most 200 characters. Without it, the SVG is hidden from assistive technology |

The result contains `svg`, `dataUrl` (a CSS `url("data:…")` value), `size`,
`width`, `height`, `color`, `purpose`, `assetId`, `revision`, `mimeType` and a
deterministic `fileName`.

### `validateBorderAsset(value) → HorizontalBorderAsset`

Validates an unknown value against the asset contract and returns it typed.
`renderBorder` and `exportBorderSvg` call it on every use.

### `validateIconAsset(value) → IconAsset`

The same for an icon. `renderIcon` calls it on every use.

### `isHexColor(value) → boolean`

`true` when `value` is a `#RRGGBB` string.

### `renderDrawing(drawing, { color, width? }) → DrawingRender`

Renders plain geometry — `{ width, height, shapes }`, the drawing area and
shapes in document order — as one standalone SVG with `color`, `width`,
`height`, `svg` and `dataUrl`. `color` is required; `width` defaults to the
drawing area's width and the height follows its aspect ratio. The SVG has the
same form as the asset renderers' output (one filled path, `aria-hidden`, no
ids or external references). It is used to preview imported artwork before it
becomes an asset; the importer itself is the separate `kbach-khmer-svg-import`
workspace package, so this library still has no XML parser.

### `validateDrawing(value) → Drawing`

Validates a drawing with the same shape rules and limits as asset geometry.
Error paths start with `drawing.`.

### `shapeBounds(shape) → [minX, minY, maxX, maxY]`

The exact area a valid shape spans, in user units. For an outline this is where
its curves really go, not where their control points are.

### Constants

- `BORDER_SCHEMA_VERSION` — the asset schema version this engine supports (`1`).
- `TECHNICAL_LIMITS` — provisional engineering limits: motif size 4–512 CSS
  px, export dimensions up to 8192 px, at most 256 shapes per repeat unit,
  256 points per polygon, 256 contours per outline and 4096 outline segments
  per drawing, and exported SVG files up to 5 MB. These protect memory and output size. **They are not
  cultural or design rules.** Each asset declares its own narrower motif size
  range.

## Errors

Invalid input throws `KbachKhmerError` with a `code`, the offending `path` and
a readable `message`:

| `code`                       | When                                                                               |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| `INVALID_OPTION`             | Missing, non-finite, out-of-range or wrongly typed option, or a non-object options |
| `EXPORT_TOO_LARGE`           | `exportBorderSvg` would write a file above `TECHNICAL_LIMITS.maxExportBytes`       |
| `UNKNOWN_OPTION`             | An option key the function does not support (e.g. `colour`)                        |
| `INVALID_ASSET`              | Malformed asset definition                                                         |
| `UNSUPPORTED_SCHEMA_VERSION` | An asset `schemaVersion` other than `1`                                            |

```js
try {
  renderBorder(devGeometricBorder, { color: "red" });
} catch (error) {
  if (error instanceof KbachKhmerError) {
    error.code; // "INVALID_OPTION"
    error.path; // "options.color"
    error.message; // 'options.color: must be a hex color in #RRGGBB format …'
  }
}
```

## Asset contract (schema version 1)

A horizontal border is plain data (`HorizontalBorderAsset`):

| Field           | Meaning                                                                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `schemaVersion` | `1`                                                                                                                                                                                                                                  |
| `kind`          | `"horizontal-border"`                                                                                                                                                                                                                |
| `id`            | Stable lowercase kebab-case identifier, kept across revisions                                                                                                                                                                        |
| `revision`      | Identifier of this exact geometry and metadata revision                                                                                                                                                                              |
| `label`         | Plain technical label. **Not** a reviewed Khmer or English name                                                                                                                                                                      |
| `repeatUnit`    | `{ width, height }` in user units. A tile's viewBox is `0 0 width height`                                                                                                                                                            |
| `shapes`        | `rect`, `polygon`, `circle` or `outline` shapes inside the repeat unit, filled with the foreground color                                                                                                                             |
| `color`         | `{ default }` — the single editable color slot, `#RRGGBB`                                                                                                                                                                            |
| `motifSize`     | `{ default, min, max }` in CSS pixels of repeat-unit width                                                                                                                                                                           |
| `provenance`    | `development-fixture` (test geometry), `release-snapshot` (released from a culturally approved catalog publication; always `approved`), or `catalog-publication` (published by the API from an imported file; always `not-reviewed`) |
| `review`        | `{ status: "not-reviewed" \| "approved" }`. Fixtures must be `not-reviewed`                                                                                                                                                          |

Geometry is a deliberately narrow, validated vocabulary. The library does not
parse or sanitize arbitrary SVG; uploaded artwork is converted and validated
by `kbach-khmer-svg-import` and the API. Shapes must lie inside the repeat unit, so tiles join edge to edge.

An `outline` is made of closed contours, each a `start` point and a list of
segments: `["L", x, y]` for a straight line, `["C", x1, y1, x2, y2, x, y]` for a
cubic curve. `hole: true` cuts a contour out of the outline, so the page shows
through. Curves are stored and drawn exactly, never flattened into short lines.
Every point of a curve must lie inside the drawing area; its control points may
lie outside. Holes must lie inside a solid contour. The direction a contour is
drawn in does not matter.

```js
// An oval with an oval opening.
({
  type: "outline",
  contours: [
    {
      start: [12, 6],
      segments: [
        ["C", 16, 0, 32, 0, 36, 6],
        ["C", 32, 12, 16, 12, 12, 6],
      ],
      hole: false,
    },
    {
      start: [17, 6],
      segments: [
        ["C", 20, 3, 28, 3, 31, 6],
        ["C", 28, 9, 20, 9, 17, 6],
      ],
      hole: true,
    },
  ],
});
```

## Determinism

The same asset revision and options always produce byte-identical output.
Numbers are rounded to at most four decimal places, with no exponent notation.
No random IDs are generated, so several borders can share a page.

## Releasing artwork

`pnpm release:assets` copies artwork from the public catalog into this package.
It takes only published assets with a recorded cultural approval. It needs a
running API, but no sign-in. It never commits anything or contacts npm.

```bash
pnpm release:assets --api http://localhost:8085 --version 0.2.0 --dry-run
```

1. Run it with `--dry-run` to see the changes, then again without it.
2. It writes `src/assets/<id>.ts`, `release-manifest.json`, and the version and
   exports in `package.json`. The same catalog always gives the same files.
3. Run `pnpm check`, then review the changed files.

| Option         | Effect                                              |
| -------------- | --------------------------------------------------- |
| `--only a,b`   | Take only these assets. The others stay as released |
| `--remove a,b` | Leave these released assets out from now on         |
| `--dry-run`    | Show the changes and write nothing                  |

Rules:

- A changed set of assets needs a higher version.
- A released revision never changes. New artwork needs a new catalog revision.
- An asset that leaves the catalog stays in the package until `--remove` names
  it. Versions that people already installed keep it.
- The command warns when reuse terms are undecided. Decide them before
  publishing to npm.
- **Never release test shapes.** The command cannot tell test artwork from real
  artwork, so check every asset before publishing.

`pnpm verify:release` rehearses a release in a temporary folder with synthetic
shapes. Add `--api <url>` to rehearse with a running catalog.

## License

The code and the geometric test samples use the [MIT License](LICENSE).

Khmer artwork added in a later release is not covered by it. Each piece will
carry its own reuse terms, listed in `release-manifest.json`.

## Changes

### 0.1.1

- Fixed a faint line that could appear above or below a border when it was
  scaled or printed. `backgroundImage` now has transparent space below the
  drawing, and `backgroundSize` includes it. The drawing, `tileSvg`, `height`
  and exported files are unchanged.
- Borders whose height is not a whole number of pixels are drawn more
  accurately. Browsers used to squeeze or stretch them slightly.

### 0.1.0

- First release.
