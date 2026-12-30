# Kbach Khmer — Artwork and export standard

**Status** — Proposed pilot standard. Design owns artwork quality, documentation owns attribution and context, and engineering owns validation and output consistency.

## Asset types

| Type | Drawing and rendering contract |
| --- | --- |
| Standalone ornament | Preserve aspect ratio and intended clear space when scaling |
| Horizontal border | Declare repeat-unit bounds, baseline and orientation; verify the left and right edges join |
| Corner | Declare intended corner, anchor and permitted transformations; review mirroring or rotation before supporting them |
| Textile pattern | Declare tile bounds and supported repetition axes; verify every repeating edge |

The first implementation supports the pilot horizontal border. Since 30 December 2026 the library also supports textile and other surface patterns as `repeating-pattern`, which always repeats in both directions. The API and the website do not support it yet. An asset that repeats along a line is a border; one that repeats in both directions is a pattern. Add other types with their own representative artwork and acceptance examples.

## Source preparation

Retain the editable source drawing and export an SVG with a stable viewBox. Use paths and supported vector shapes. Identify named color slots explicitly so customization changes intended regions. Keep deliberate transparent regions and motif proportions. Convert text in artwork to reviewed paths where necessary, while preserving text descriptions separately for accessibility and search.

Record intended display sizes and test small and large renderings. A detailed motif needs a documented minimum usable size established through inspection. Do not assume every ornament will remain legible at icon scale.

## SVG intake and optimization

The backend validates document structure and permitted SVG features before generating public previews. Reject scripts, event handlers, external file references and unsupported embedded content. Establish supported elements, attributes and resource limits in implementation. Test the validator with representative valid and invalid files.

Optimize a copy of the source and compare it with the reviewed original. Preserve viewBox geometry, repeat bounds, color slots, clipping and other supported details. Keep identifiers safe when several ornaments appear on the same page. Record the checksum of the approved optimized artifact.

## Customization contract

Each definition specifies defaults, supported properties and valid ranges. For the pilot, accept one foreground color and a positive motif size within an agreed tested range. Changing motif size scales width and height together. Repetition derives from the declared repeat unit. Reject invalid or unsupported options with a useful message.

The library and playground use the same engine and configuration schema version. Serialization should produce consistent output for equivalent settings. Represent cultural usage guidance in accompanying metadata and examples, with explicit sources for enforced constraints.

## Output contracts

| Format | Required behavior |
| --- | --- |
| SVG | Opens independently, preserves colors and geometry, and includes explicit dimensions and a viewBox |
| PNG | Matches the preview at requested pixel dimensions and preserves transparency where selected; export failures are visible |
| CSS | Includes sufficient background or border values and an available asset reference to reproduce the preview |
| JavaScript example | Uses the displayed asset revision and documented options supported by the corresponding package version |

Record dimensions, settings and revision for exported verification samples. Test CSS in a plain page independent of the catalog's styling. Keep browser canvas conversion outside the renderer so the core can run without browser globals.

## Quality review

Inspect at 360 and 1280 pixel page widths, fractional scaling and widths that end inside a repeat unit. Check visible seams, clipping, unwanted whitespace, distortion, color changes and overflow. Inspect SVG and PNG independently of the preview. The design lead signs off visual results and the cultural reviewer confirms any culturally meaningful adaptation.

A failed check returns the specific file and configuration for correction. Recheck affected outputs after optimization or engine changes. Retain accepted samples with the release evidence.
