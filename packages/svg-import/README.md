# kbach-khmer-svg-import (authoring tool, first version)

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

const result = importSvg(bytes, { kind: "icon" }); // or "horizontal-border"
if (result.ok) {
  const { drawing, color, counts } = result.artwork;
  const preview = renderDrawing(drawing, { color, width: 96 });
} else {
  for (const issue of result.issues) {
    console.log(issue.element, issue.attribute, issue.line, issue.message, issue.fix);
  }
}
```

- Input: a `Uint8Array` (UTF-8, optional BOM) or a string.
- Success: `{ ok: true, artwork: { kind, drawing, color, counts }, notes, details }`.
  `drawing` is `{ width, height, shapes }`, valid under the library's
  `validateDrawing`. `color` is the file's single fill color, `#rrggbb`.
- Failure: `{ ok: false, issues, notes, details }`. Every issue has a `code`,
  a one-sentence `message`, a practical `fix`, and where known the `element`
  (for example `<path id="leaf">`), `attribute` and `line`.
- `details` always reports the `viewBox` (when readable), every fill color
  found, and the byte length, so a failed file can still be described.
- `CONVERTER_ID` (`"kbach-khmer-svg-import/1"`) names this converter and rule
  version. Store it with the result; a server re-running the conversion should
  use the same version and compare.
- `IMPORT_LIMITS`: at most 256 KB (checked before decoding or parsing), 4000
  elements and 32 nesting levels. The library adds its own limits (256 shapes,
  256 points per polygon, icon drawing area up to 1000 units).

The function is pure and deterministic: the same bytes and `kind` always give
the same result. It uses no browser globals, so it runs in Node.js and in the
browser.

## What converts

| SVG                                                                                          | Becomes                | Conditions                                                                                                           |
| -------------------------------------------------------------------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `<svg viewBox>`                                                                              | The drawing area       | `viewBox` required. Moved to (0, 0). Icons must be square. `width`/`height` are ignored.                             |
| `<rect>`                                                                                     | `rect`                 | No rounded corners. Rotated or skewed rectangles become a `polygon`.                                                 |
| `<circle>`, `<ellipse rx = ry>`                                                              | `circle`               | Under a uniform scale (rotation and reflection allowed).                                                             |
| `<polygon>`, `<polyline>`                                                                    | `polygon`              | Filled polylines are closed, as SVG draws them (noted).                                                              |
| `<path>`                                                                                     | One or more `polygon`s | Only straight segments: `M L H V Z`, absolute or relative. Separate, non-overlapping parts become separate polygons. |
| `<g>`, `transform`                                                                           | —                      | Transforms are applied exactly (`matrix`, `translate`, `scale`, `rotate`, `skewX`, `skewY`).                         |
| `<title>`, `<desc>`, `<metadata>`, editor namespaces (Inkscape, Sodipodi, Illustrator, RDF…) | —                      | Ignored, with a note.                                                                                                |

Shapes keep their document order (later shapes draw on top, as in the file),
their proportions and the empty space inside the viewBox. A border's viewBox
is the repeat unit, so space at its left and right edges stays part of the
tile. Coordinates are rounded to 4 decimal places.

Fill handling: `fill` is inherited from groups and may be set by attribute or
inline `style`. `currentColor` is accepted only when a fixed `color` is set
in the file. When no fill is set anywhere, SVG's default black applies, with a
note. Shapes with no fill and no stroke, or with no area, are skipped with a
note, because they draw nothing.

## What is refused (first-version limits)

Nothing is approximated, merged or dropped silently. Each of these stops the
conversion with an issue that names the element and gives a fix:

- **Curves** in paths (`C S Q T A`). They are never flattened automatically.
- **Holes and overlapping parts in one path** (`COMPOUND_PATH`), for example a
  ring drawn with `fill-rule="evenodd"`. The library has no holes.
- **Self-intersecting outlines** such as a bow tie.
- **More than one color**, and partial transparency (`opacity`,
  `fill-opacity`, colors with alpha below 1).
- **Strokes.** Outline them into filled shapes first.
- **Rounded rectangles**, true ellipses, and transforms that would turn a
  circle into an ellipse.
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
a supported icon, a border with space at its edges, a closed straight path,
an unsupported curve and an unsupported compound path. `test/import.test.ts`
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
