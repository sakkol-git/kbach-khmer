# 14. Importing SVG artwork: designer guide

Status: first version of the importer, used in the local demo at `/studio/designer/new`.

This guide is for designers who submit an icon or a horizontal border. You export an SVG from your drawing program and choose it in the studio; the site converts it into the library's shapes and shows a preview drawn from those shapes. You never edit code or JSON.

Converting a file only checks its geometry. It says nothing about whether the artwork is Khmer, whether names or meanings are correct, or whether it may be reused. Those come from the details you enter and from review.

## Steps

1. **Choose the asset type.** An icon is a single square drawing, while a border file contains one horizontal repeat unit.
2. **Choose or drop the SVG file** (up to 256 KB). The result card shows the file name, the viewBox found, the foreground color and the shape counts, or a list of problems.
3. **Check the preview.** Icons: enlarged, then at 16, 24, 32 and 48 px. Borders: one tile with dashed edges, four tiles side by side with marks at each seam, and the border at actual size.
4. **Fill in the details:** working name, creator, source, reuse terms, and purpose for icons. Khmer name and Khmer terminology or cultural notes are optional; enter only what a Khmer speaker or expert has given you, and leave them empty rather than guess.
5. **Save draft** whenever you like; incomplete drafts are fine. **Submit** when everything is filled in; the revision then becomes read-only.

If a file fails, nothing changes: the details you typed and the previous artwork stay as they were. Correct the file and choose it again. Choosing a new file after a review starts that review over for the new artwork.

The original file is kept with the submission as evidence, with its name and SHA-256 checksum. Reviewers can download it but it is never displayed as a web page.

## A working sample

This icon converts as shown (1 circle, 1 polygon, 3 rectangles, color `#8b5e34`). It is plain test geometry, not Khmer artwork. A copy is linked from the studio as "sample icon", next to a sample border.

```svg
<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
  <title>Gate with lamp (test drawing)</title>
  <g fill="#8B5E34">
    <rect x="4" y="11" width="3" height="9"/>
    <rect x="17" y="11" width="3" height="9"/>
    <polygon points="12,3 21,10 3,10"/>
    <circle cx="12" cy="15" r="2"/>
  </g>
  <rect x="2" y="20" width="20" height="2" fill="#8b5e34"/>
</svg>
```

## Preparing the drawing

- **Artboard = drawing area.** The SVG `viewBox` is used as is; empty space inside it is kept.
  - Icons: a square artboard, for example 24 × 24 or 48 × 48.
  - Borders: the artboard is exactly one repeat unit. Space at the left and right edges sets the gap between repeats, so keep it if you want it. Nothing may extend past the artboard.
- **Filled shapes, one solid color.** No strokes, gradients, transparency, masks, clipping or effects.
- **Straight edges and circles.** Rectangles with square corners, circles, polygons and paths made of straight segments. Rotated rectangles are fine.
- **Not supported yet:** curves, shapes with holes, text, symbols and clones, embedded images.

## Export settings

| Program | Steps |
| --- | --- |
| Adobe Illustrator | Object › Path › Outline Stroke on stroked shapes; Type › Create Outlines on text. Then File › Export › Export As › SVG with Styling: Presentation Attributes, Font: Convert to Outlines, Object IDs: Minimal, Decimal: 2 or more. |
| Inkscape | Path › Stroke to Path and Path › Object to Path. Edit › Clone › Unlink Clone. Then File › Save As › **Plain SVG**. Editor data (sodipodi, inkscape) is ignored either way. |
| Figma | Outline stroke and Flatten where needed, then Export › SVG with "Include id attribute" off and "Outline text" on. |

Use px or unitless numbers. Hidden layers should be deleted rather than hidden.

## Common corrections

Each problem in the result card names the element (with its `id` when it has one), often the attribute and line, and a fix. The most frequent ones:

| Message says | What to do |
| --- | --- |
| The path contains a curve segment (C, Q, A…) | Redraw the curve with straight segments or corner points, so you control the final shape. The importer never approximates curves. |
| One path with overlapping or nested parts (often a shape with a hole) | Split the shape into pieces without a hole (for example a ring into two halves or four segments), or redraw it. Holes are not filled in automatically. |
| The drawing uses 2 colors | Give every shape the same fill. If the colors carry meaning, submit each color layer as its own asset. |
| The shape has a stroke | Outline the stroke into a filled shape and remove the stroke. |
| Text is not supported | Convert text to outlines. |
| No viewBox / the icon is not square | Export again from a drawing program, which writes the viewBox from the artboard; use a square artboard for icons. |
| Shape extends outside the drawing area | Move it inside the artboard, or enlarge the artboard (for a border, by the same amount on both sides if the spacing should stay even). |
| Opacity is below 100 % | Set layer and object opacity to 100 %. |
| Rounded corners / ellipse | Use square corners or a circle, or draw the shape as a polygon. |
| `<use>`, symbol, gradient, clip path, mask, filter | Expand, release or remove it before exporting (the message names the menu command). |
| Script, event handler, link, embedded HTML or image | Export again as a plain SVG from a drawing program; these never belong in artwork. |
| DOCTYPE or malformed XML | Export again; do not edit the file by hand. |

A note (shown in grey) is not a problem: for example, an invisible shape that was skipped, editor data that was ignored, or an open path that was closed the way SVG fills it.

Developer details: `packages/svg-import/README.md`. API handoff: [document 13](13-icon-workflow-ui-and-api-handoff.md).
