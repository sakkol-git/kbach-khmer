# kbach-khmer-svg-import (authoring tool)

Converts a designer's SVG file into Kbach Khmer drawing geometry, or explains
why it cannot. It is used by the website's designer screens and is meant to be
run again by the API on the stored original file.

> **Private, version 0.0.0.** Not published. It is an authoring tool, kept
> apart from the runtime library: people who only call `renderIcon` or
> `renderBorder` never load an XML parser. The library itself has no
> dependencies; this package depends on `kbach-khmer` and
> [`saxes`](https://github.com/lddubeau/saxes) (a strict, non-validating XML
> parser that never fetches anything).

Converting a file says nothing about whether it is Khmer artwork, whether its
cultural content is correct, or whether it may be reused. Those questions
belong to the people reviewing the submission.

## Usage

```js
import { importSvg } from "kbach-khmer-svg-import";
import { renderDrawing } from "kbach-khmer";

const result = importSvg(bytes, { kind: "icon" });
if (result.ok) {
  const { drawing, color, counts } = result.artwork;
  const preview = renderDrawing(drawing, { color, width: 96 });
} else {
  for (const issue of result.issues) {
    console.log(issue.element, issue.attribute, issue.line, issue.message, issue.fix);
  }
}
```

- `kind` is `"icon"`, `"horizontal-border"`, `"repeating-pattern"` or `"loader"`. For a border and
  a pattern, the viewBox is one repeat unit, edge to edge.
- Input: a `Uint8Array` (UTF-8, optional BOM) or a string.
- Success: `{ ok: true, artwork: { kind, drawing, color, counts }, notes, details }`.
  `drawing` is `{ width, height, shapes }`, valid under the library's
  `validateDrawing`. `color` is the file's single fill color, `#rrggbb`.
- Failure: `{ ok: false, issues, notes, details }`. Every issue has a `code`,
  a one-sentence `message`, a practical `fix`, and where known the `element`
  (for example `<path id="leaf">`), `attribute` and `line`.
- `details` always reports the `viewBox` (when readable), every fill color
  found, and the byte length, so a failed file can still be described.
- `CONVERTER_ID` (`"kbach-khmer-svg-import/4"`) names this converter and rule
  version. Version 2 added curves and holes; every file version 1 accepted
  still converts to the same geometry. Version 3 added loaders and
  version 4 repeating patterns; the kinds before them convert exactly as they
  did. Store it with the result; a server re-running the conversion should
  use the same version and compare.
- `IMPORT_LIMITS`: at most 256 KB (checked before decoding or parsing), 4000
  elements and 32 nesting levels. The library adds its own limits (256 shapes,
  256 points per polygon, 256 contours per outline, 4096 outline segments per
  drawing, icon drawing area up to 1000 units).

The function is pure and deterministic: the same bytes and `kind` always give
the same result. It uses no browser globals, so it runs in Node.js and in the
browser.

## Loaders

With `kind: "loader"`, every top-level group is one part and needs its own
`id`. The movement is written in the file, where browsers and drawing programs
ignore it:

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 32" data-duration="1800">
  <g id="dot-1" data-step="true" data-motion='[{"type":"trail","from":0.2,"phase":0,"times":1}]'>
    <circle cx="16" cy="16" r="10"/>
  </g>
</svg>
```

The artwork then also has `movement: { duration, parts }`. Each part gives its
`name`, how many of the `drawing.shapes` belong to it, `step` and `motions`.

- `startingMovement(svg)` suggests a movement for a file that has none.
- `withMovement(svg, settings)` returns the same file with a movement written in
  it and nothing else changed.
- `draftLoader(artwork, color)` gives the library's loader for a preview.

## What converts

| SVG                                                                                          | Becomes                 | Conditions                                                                                   |
| -------------------------------------------------------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------- |
| `<svg viewBox>`                                                                              | The drawing area        | `viewBox` required. Moved to (0, 0). Icons must be square. `width`/`height` are ignored.     |
| `<rect>`                                                                                     | `rect`                  | Rotated or skewed: a `polygon`. Rounded corners: an `outline` (noted).                       |
| `<circle>`, `<ellipse>`                                                                      | `circle`                | Equal radii under a uniform scale. Otherwise an `outline` of four curves (noted).            |
| `<polygon>`, `<polyline>`                                                                    | `polygon`               | Filled polylines are closed, as SVG draws them (noted).                                      |
| `<path>`, straight lines only                                                                | One or more `polygon`s  | Separate parts that do not overlap become separate polygons.                                 |
| `<path>` with curves or holes                                                                | One `outline`           | All commands, `M L H V C S Q T A Z`. Curves are kept exactly; arcs become curves (noted).    |
| `fill-rule`                                                                                  | Solid and hole contours | `nonzero` and `evenodd`, inherited, by attribute or `style`.                                 |
| `<g>`, `transform`                                                                           | —                       | Transforms are applied exactly (`matrix`, `translate`, `scale`, `rotate`, `skewX`, `skewY`). |
| `<title>`, `<desc>`, `<metadata>`, editor namespaces (Inkscape, Sodipodi, Illustrator, RDF…) | —                       | Ignored, with a note.                                                                        |

A path with several contours is checked before it is accepted: along lines
through every contour, the outline must fill exactly what the file's fill rule
fills. The check follows curves as fine line segments; the stored curves are
never flattened. Contours that change nothing are left out, with a note.

Shapes keep their document order (later shapes draw on top, as in the file),
their proportions and the empty space inside the viewBox. A border's viewBox
is the repeat unit, so space at its left and right edges stays part of the
tile. Coordinates are rounded to 4 decimal places.

Fill handling: `fill` is inherited from groups and may be set by attribute or
inline `style`. `currentColor` is accepted only when a fixed `color` is set
in the file. When no fill is set anywhere, SVG's default black applies, with a
note. Shapes with no fill and no stroke, or with no area, are skipped with a
note, because they draw nothing.

## What is refused

Nothing is approximated, merged or dropped silently; an arc or ellipse stored
as curves has a note (`ARC_CONVERTED`). Each of these stops the
conversion with an issue that names the element and gives a fix:

- **Parts of one path that cross and leave an opening** (`COMPOUND_PATH`).
  Holes that lie inside a solid part are fine.
- **Self-intersecting outlines** (`SELF_INTERSECTING`) such as a bow tie.
- **More than one color**, and partial transparency (`opacity`,
  `fill-opacity`, colors with alpha below 1).
- **Strokes.** Outline them into filled shapes first.
- **Text, `<use>`/symbols, gradients, patterns, clip paths, masks, filters,
  markers, nested `<svg>`, `<switch>`, animation**, CSS `<style>` sheets and
  unsupported style properties.
- **Units other than px**, a transform on the root `<svg>`, and shapes that
  extend outside the viewBox (`OUT_OF_BOUNDS`).
- **Hidden content** (`display: none`, `visibility: hidden`): delete it or make
  it visible.

Security (the file is treated as untrusted input):

- Malformed XML, a `<!DOCTYPE>` (and so any entity declaration), and
  processing instructions are rejected before anything is interpreted.
- `<script>`, `on…` event handler attributes, `<foreignObject>` and XHTML
  content, `<iframe>`/`<embed>`/`<object>`, `<image>`, every `href`/`xlink:href`,
  and every `url(…)` reference are rejected wherever they appear, including
  inside `<defs>`.
- Attributes and style properties are checked against allowlists. Unknown
  ones that could change appearance are refused; known inert ones (ids,
  editor hints, `shape-rendering`…) are ignored.
- The importer never returns or re-serializes the uploaded markup. Callers
  show previews by rendering the returned geometry with the library.

## Samples and tests

`samples/` holds original test drawings (plain geometry, not Khmer artwork):
a supported icon, a border with space at its edges, a pattern, a closed straight path,
a curved path and a path with a hole. `test/import.test.ts`
covers them plus malformed input, disallowed content, multiple colors and the
limits, and compares each accepted sample with the original by point
sampling.

```bash
pnpm --filter kbach-khmer-svg-import test
pnpm --filter kbach-khmer-svg-import typecheck
pnpm --filter kbach-khmer-svg-import build
```

Designer-facing instructions: [document 14](../../document/14-svg-import-designer-guide.md).

## Licensing

Not decided. Nothing in this package grants reuse rights to any artwork.
