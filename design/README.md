# Design system

The one description of how KhmerCanvas looks. The direction and the choices below were approved on
2026-12-29.

- [`tokens.css`](tokens.css) is the source of truth: plain CSS custom properties, no build step.
  The website (`apps/web`) exposes these tokens to Tailwind CSS through a theme block and never
  redefines a value, so edit the tokens here.
- [`check-contrast.mjs`](check-contrast.mjs) checks WCAG contrast for every color pair in both
  themes (`pnpm design:contrast`).
- [`check-values.mjs`](check-values.mjs) fails when the website uses a size, corner, spacing,
  duration or color that is not a token (`pnpm design:values`).

Both checks run in `pnpm check` and in CI. The `kbach-khmer` library ships no CSS and does not use
these tokens.

## Direction: show how it is drawn

Kbach is built from units, axes and repetition. The site shows that construction: large artwork,
its repeat unit, its guide lines. **The interface is ink on white, and only the artwork has
color.** Everything else stays flat and quiet: hairlines, no decoration, no shadows on the page.

## Text

Seven roles. In the website they are the classes `text-display` to `text-caption`.

| Role         | Size (px) | Use                                                            |
| ------------ | --------- | -------------------------------------------------------------- |
| `display`    | 44–112    | The homepage title and layout examples. One per page at most   |
| `title`      | 36–56     | Page titles and homepage sections                              |
| `heading`    | 26–32     | Sections, and the titles of working pages (asset page, Studio) |
| `subheading` | 20        | Cards, asset names, lead paragraphs                            |
| `body`       | 16        | Text and form fields                                           |
| `small`      | 14        | Controls, tables, secondary text                               |
| `caption`    | 13        | Help text and badges. Nothing is smaller                       |

- Three weights: regular 400, medium 500 for controls and names, semibold 600 for titles.
- `display` and `title` use -0.04em letter spacing and `heading` -0.015em. All other text uses none.
- Mark Khmer text with `lang="km"`. It then uses Kantumruy Pro with taller lines and **no letter
  spacing**, which would split Khmer letter clusters.
- Short Khmer display titles with the class `khmer-title` use **Moul**. It has one weight, so it is
  never made bold, and it is never used for running text. Other Khmer headings use Kantumruy Pro for
  now; the design lead has still to confirm this.
- Code keeps Geist Mono, also on a page with `lang="km"`.

## Space, controls and corners

- Spacing uses the 4px steps `--space-*`: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96.
- Controls have two heights: `control` 44px, and `control-compact` 36px for dense rows. A compact
  control has the `touch-area` class, so it still takes a 44px touch.
- Corners: `control` 6px for buttons, fields and badges; `panel` 12px for cards, code and dialogs.
  Artwork and its stage are always square.
- Only menus and dialogs cast a shadow (`--shadow-float`).

## Color

- Main actions are ink (`--color-action`) and turn light in the dark theme. One per view.
- Links share the text color and are always underlined, except in navigation and lists of names.
- Danger, success and warning colors mean status and nothing else. Give a status a word or a sign
  as well as a color. A state that waits for someone uses an outlined badge.
- Show artwork on `--color-canvas`, never on a status color.
- Artwork starts in green, `DEFAULT_COLOR` in `lib/artwork.ts`, wherever a visitor can change its
  color. Docs show each asset's own default.
- No interface color claims a cultural meaning. Such a claim needs the documentation lead's
  confirmation and a source first (document 06).
- Use the semantic tokens in components, not the scale steps. Steps: 1–2 backgrounds, 3–5 fills,
  6–8 borders, 9–10 solid fills, 11 secondary text, 12 primary text.
- The flags in the language menu are the one exception to an interface without color. They keep their
  official colors and square corners, and always stand next to the language's name.
- Themes: light by default, dark from `prefers-color-scheme`, or forced with `data-theme` on the
  root element.

## Motion

| Token                | Time   | Use                              |
| -------------------- | ------ | -------------------------------- |
| `--duration-press`   | 120ms  | Press and hover                  |
| `--duration-control` | 200ms  | Tabs and selected states         |
| `--duration-panel`   | 320ms  | Menus and dialogs                |
| `--duration-page`    | 400ms  | A piece moving into its own page |
| `--duration-draw`    | 1200ms | The homepage drawing, once       |

All are 0 under `prefers-reduced-motion`.

The shared pieces are in `apps/web/src/components`: `Compare` (the divider; `controls` take the place of its slider, which stays for the keyboard), `ArtworkDrawing` (the
drawing view) and `Wall` (one color for every piece). A list of choices beside a page, such as the docs
contents and the catalog options, uses the class `rail`: a hairline, with the chosen item in full ink.

An area may be filled with the chosen color: use the class `art-flood` with `floodStyle` from
`lib/artwork.ts`. Everything on it is then black or white, whichever reads better.

## Empty, loading and failed states

- Nothing to show, not found, failed: use `StateMessage` or `StatePage`
  (`apps/web/src/components/StateMessage.tsx`). They draw a border with one tile left out as
  construction lines, then say what happened and give the next step.
- Loading: grey blocks in the shape of the page, so nothing jumps.

## Fonts

Geist, Geist Mono, Kantumruy Pro and Moul are licensed under the SIL Open Font License. The website
serves its own copies from the Fontsource packages; do not load them from a third-party CDN.

## Changing tokens

1. Edit `tokens.css`. The dark scales appear twice (`[data-theme="dark"]` and the
   `prefers-color-scheme` block) and must match; the contrast check enforces this.
2. Run `pnpm design:contrast` and `pnpm design:values`.
3. Update this page. `apps/web/src/lib/share-image.tsx` repeats three colors for link previews,
   which cannot read CSS.

A line that truly needs another value says why in a comment: `/* design-ok: paper */`.

## Still open

1. Is the warm gray right next to the first real artwork?
2. Are the Khmer line heights right with real names from the asset inventory?
3. Khmer interface wording needs a Khmer proofreader before release.
